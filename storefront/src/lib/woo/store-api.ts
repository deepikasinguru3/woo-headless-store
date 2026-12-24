import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { config } from "@/lib/config";
import { decodeEntities } from "@/lib/format";
import type {
  Address,
  BillingAddress,
  Cart,
  Category,
  CheckoutResult,
  Paginated,
  Product,
} from "./types";

/**
 * WooCommerce Store API client (wc/store/v1).
 *
 * The Store API is public and is what the WooCommerce block cart/checkout use.
 * Catalog reads are cached with `use cache` and tagged so the WooCommerce
 * webhook (see app/api/revalidate) can refresh them when products change.
 *
 * Cart calls are never cached. A cart is identified by the `Cart-Token` header,
 * which we keep in an httpOnly cookie (see lib/cart-session.ts). Requests that
 * carry a Cart-Token skip WooCommerce's nonce check, so the browser never talks
 * to WordPress directly; everything goes through Next.js on the server.
 */

export class WooError extends Error {
  constructor(
    message: string,
    public status: number,
    public code: string,
  ) {
    super(message);
  }
}

const base = () => `${config.wordpressUrl}/wp-json/wc/store/v1`;

/** False until WORDPRESS_URL is set (e.g. a first Vercel deploy before WordPress is online). */
export function hasWordPress() {
  return Boolean(process.env.WORDPRESS_URL);
}

async function storeFetch(
  path: string,
  init: RequestInit & { cartToken?: string } = {},
): Promise<Response> {
  const { cartToken, headers, ...rest } = init;
  const res = await fetch(`${base()}${path}`, {
    ...rest,
    cache: "no-store",
    headers: {
      Accept: "application/json",
      ...(rest.body ? { "Content-Type": "application/json" } : {}),
      ...(cartToken ? { "Cart-Token": cartToken } : {}),
      ...headers,
    },
  });
  if (!res.ok) {
    let code = "woo_error";
    let message = `WooCommerce request failed (${res.status})`;
    try {
      const body = await res.json();
      code = body.code ?? code;
      message = stripTags(body.message ?? message);
    } catch {
      /* non-JSON error body */
    }
    throw new WooError(message, res.status, code);
  }
  return res;
}

function stripTags(html: string) {
  return decodeEntities(html.replace(/<[^>]*>/g, "")).trim();
}

// ---------------------------------------------------------------------------
// Catalog (cached)
// ---------------------------------------------------------------------------

export type ProductSort = "latest" | "price-asc" | "price-desc" | "popularity" | "rating" | "title";

const SORTS: Record<ProductSort, { orderby: string; order: string }> = {
  latest: { orderby: "date", order: "desc" },
  "price-asc": { orderby: "price", order: "asc" },
  "price-desc": { orderby: "price", order: "desc" },
  popularity: { orderby: "popularity", order: "desc" },
  rating: { orderby: "rating", order: "desc" },
  title: { orderby: "title", order: "asc" },
};

export interface ProductQuery {
  page?: number;
  perPage?: number;
  categoryId?: number;
  search?: string;
  sort?: ProductSort;
  onSale?: boolean;
  featured?: boolean;
  inStockOnly?: boolean;
}

export async function getProducts(query: ProductQuery = {}): Promise<Paginated<Product>> {
  "use cache";
  cacheLife("hours");
  cacheTag("products");
  if (!hasWordPress()) return { items: [], total: 0, totalPages: 1 };

  const sort = SORTS[query.sort ?? "latest"] ?? SORTS.latest;
  const params = new URLSearchParams({
    page: String(query.page ?? 1),
    per_page: String(query.perPage ?? 12),
    orderby: sort.orderby,
    order: sort.order,
  });
  if (query.categoryId) params.set("category", String(query.categoryId));
  if (query.search) params.set("search", query.search);
  if (query.onSale) params.set("on_sale", "true");
  if (query.featured) params.set("featured", "true");
  if (query.inStockOnly) params.set("stock_status", "instock");

  const res = await storeFetch(`/products?${params}`);
  return {
    items: (await res.json()) as Product[],
    total: Number(res.headers.get("X-WP-Total") ?? 0),
    totalPages: Number(res.headers.get("X-WP-TotalPages") ?? 1),
  };
}

export async function getProductBySlug(slug: string): Promise<Product | null> {
  "use cache";
  cacheLife("hours");
  cacheTag("products", `product:${slug}`);
  if (!hasWordPress()) return null;

  const res = await storeFetch(`/products?slug=${encodeURIComponent(slug)}`);
  const items = (await res.json()) as Product[];
  return items[0] ?? null;
}

export async function getCategories(): Promise<Category[]> {
  "use cache";
  cacheLife("hours");
  cacheTag("categories");
  if (!hasWordPress()) return [];

  const res = await storeFetch(`/products/categories?per_page=100&hide_empty=true`);
  const all = (await res.json()) as Category[];
  return all.filter((c) => c.slug !== "uncategorized");
}

export async function getCategoryBySlug(slug: string): Promise<Category | null> {
  const categories = await getCategories();
  return categories.find((c) => c.slug === slug) ?? null;
}

// ---------------------------------------------------------------------------
// Cart (never cached, scoped to a Cart-Token)
// ---------------------------------------------------------------------------

export interface CartResponse {
  cart: Cart;
  /** WooCommerce may issue a new token; always persist the returned one. */
  token: string;
}

async function cartRequest(
  path: string,
  token: string | undefined,
  init: RequestInit = {},
): Promise<CartResponse> {
  const res = await storeFetch(path, { ...init, cartToken: token });
  const cart = (await res.json()) as Cart;
  return { cart, token: res.headers.get("Cart-Token") ?? token ?? "" };
}

/** Read a cart. Without a token this returns an empty cart and a fresh token. */
export function fetchCart(token?: string) {
  return cartRequest("/cart", token);
}

/**
 * Run a cart mutation. If there is no token yet, or the stored one has expired,
 * a fresh one is fetched first so the request can skip the nonce check.
 */
export async function mutateCart(
  token: string | undefined,
  path: string,
  body: Record<string, unknown>,
): Promise<CartResponse> {
  let activeToken = token || (await fetchCart()).token;
  try {
    return await cartRequest(path, activeToken, { method: "POST", body: JSON.stringify(body) });
  } catch (err) {
    // Expired or invalid token: start a new cart session and retry once.
    if (err instanceof WooError && (err.status === 401 || err.status === 403)) {
      activeToken = (await fetchCart()).token;
      return cartRequest(path, activeToken, { method: "POST", body: JSON.stringify(body) });
    }
    throw err;
  }
}

export const cartApi = {
  addItem: (token: string | undefined, id: number, quantity: number, variation?: { attribute: string; value: string }[]) =>
    mutateCart(token, "/cart/add-item", { id, quantity, ...(variation?.length ? { variation } : {}) }),
  updateItem: (token: string | undefined, key: string, quantity: number) =>
    mutateCart(token, "/cart/update-item", { key, quantity }),
  removeItem: (token: string | undefined, key: string) =>
    mutateCart(token, "/cart/remove-item", { key }),
  applyCoupon: (token: string | undefined, code: string) =>
    mutateCart(token, "/cart/apply-coupon", { code }),
  removeCoupon: (token: string | undefined, code: string) =>
    mutateCart(token, "/cart/remove-coupon", { code }),
  updateCustomer: (token: string | undefined, billing_address: BillingAddress, shipping_address: Address) =>
    mutateCart(token, "/cart/update-customer", { billing_address, shipping_address }),
  selectShippingRate: (token: string | undefined, package_id: number, rate_id: string) =>
    mutateCart(token, "/cart/select-shipping-rate", { package_id, rate_id }),
};

/** Place the order with the given WooCommerce payment method id (e.g. "cod" or "headless_razorpay"). */
export async function checkout(
  token: string,
  data: { billing_address: BillingAddress; shipping_address: Address; customer_note?: string },
  paymentMethod: string = config.paymentMethod,
): Promise<CheckoutResult> {
  const res = await storeFetch("/checkout", {
    method: "POST",
    cartToken: token,
    body: JSON.stringify({
      ...data,
      payment_method: paymentMethod,
      payment_data: [],
    }),
  });
  return (await res.json()) as CheckoutResult;
}
