import "server-only";
import { cookies } from "next/headers";
import { db, hasDatabase } from "@/lib/db";
import { getSettings, toProduct, variantsFor } from "./catalog";
import type { Coupon, Product, Variant } from "@/lib/types";

/**
 * Cart stored in Postgres, identified by an httpOnly cookie holding its id.
 * Prices and stock are always re-read from the products table, so a cart never
 * shows a stale price.
 */

const COOKIE = "store_cart";

export interface CartItemRef {
  productId: number;
  variantId: number | null;
  quantity: number;
}

export interface CartLine {
  key: string;
  productId: number;
  variantId: number | null;
  slug: string;
  name: string;
  variantName: string | null;
  sku: string;
  image: string | null;
  unitPrice: number;
  quantity: number;
  total: number;
  maxQuantity: number;
}

export interface CartView {
  lines: CartLine[];
  itemCount: number;
  subtotal: number;
  couponCode: string | null;
  couponError: string | null;
  discount: number;
  shipping: number;
  total: number;
  freeShippingRemaining: number | null;
  notices: string[];
}

export class CartError extends Error {}

const lineKey = (productId: number, variantId: number | null) => `${productId}:${variantId ?? 0}`;

export function effectivePrice(p: Product, v?: Variant | null) {
  if (v && v.price != null) return v.price;
  return p.salePrice != null && p.salePrice < p.price ? p.salePrice : p.price;
}

export function availableStock(p: Product, v?: Variant | null) {
  if (!p.manageStock) return 9999;
  return Math.max(0, v ? v.stock : p.stock);
}

// ---- cookie helpers --------------------------------------------------------

export async function getCartId() {
  return (await cookies()).get(COOKIE)?.value ?? null;
}

/** Server Actions only: creates the cart cookie on first use. */
async function ensureCartId() {
  const jar = await cookies();
  let id = jar.get(COOKIE)?.value;
  if (!id || !/^[0-9a-f-]{36}$/.test(id)) {
    id = crypto.randomUUID();
    jar.set(COOKIE, id, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24 * 30,
    });
  }
  return id;
}

export async function clearCartCookie() {
  (await cookies()).delete(COOKIE);
}

// ---- reading ----------------------------------------------------------------

type Sql = Awaited<ReturnType<typeof db>>;

async function loadRow(sql: Sql, id: string) {
  const [row] = await sql`select items, coupon_code from carts where id = ${id}`;
  return {
    items: (row?.items ?? []) as CartItemRef[],
    couponCode: (row?.couponCode ?? null) as string | null,
  };
}

async function loadProducts(sql: Sql, ids: number[]) {
  if (!ids.length) return new Map<number, Product>();
  const rows = await sql`select * from products where id = any(${ids}) and status = 'published'`;
  const variants = await variantsFor(rows.map((r) => r.id));
  return new Map(rows.map((r) => [r.id as number, toProduct(r, variants.get(r.id))]));
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function toCoupon(r: any): Coupon {
  return {
    id: r.id,
    code: r.code,
    type: r.type === "fixed" ? "fixed" : "percent",
    amount: r.amount,
    minSubtotal: r.minSubtotal,
    maxUses: r.maxUses,
    usageCount: r.usageCount,
    expiresAt: r.expiresAt ? new Date(r.expiresAt).toISOString() : null,
    active: r.active,
  };
}

/** Returns the discount for a coupon code, or an error message explaining why it doesn't apply. */
export async function checkCoupon(sql: Sql, code: string, subtotal: number) {
  const [row] = await sql`select * from coupons where code = ${code.trim().toUpperCase()}`;
  if (!row) return { error: `Coupon "${code}" does not exist.` } as const;
  const c = toCoupon(row);
  if (!c.active) return { error: `Coupon "${c.code}" is no longer active.` } as const;
  if (c.expiresAt && new Date(c.expiresAt) < new Date()) return { error: `Coupon "${c.code}" has expired.` } as const;
  if (c.maxUses != null && c.usageCount >= c.maxUses) return { error: `Coupon "${c.code}" has reached its usage limit.` } as const;
  if (subtotal < c.minSubtotal) return { error: `Coupon "${c.code}" needs a minimum order of ${c.minSubtotal / 100}.` } as const;
  const discount = c.type === "percent" ? Math.round((subtotal * c.amount) / 100) : Math.min(c.amount, subtotal);
  return { coupon: c, discount } as const;
}

/** Builds the full cart (prices, stock, coupon, shipping, totals) from stored items. */
export async function buildCart(sql: Sql, items: CartItemRef[], couponCode: string | null): Promise<CartView> {
  const settings = await getSettings();
  const products = await loadProducts(sql, [...new Set(items.map((i) => i.productId))]);
  const notices: string[] = [];
  const lines: CartLine[] = [];

  for (const item of items) {
    const p = products.get(item.productId);
    if (!p) {
      notices.push("An item in your cart is no longer available and was removed.");
      continue;
    }
    const v = item.variantId ? p.variants.find((x) => x.id === item.variantId) : null;
    if (item.variantId && !v) {
      notices.push(`An option of "${p.name}" is no longer available and was removed.`);
      continue;
    }
    const max = availableStock(p, v);
    if (max <= 0) {
      notices.push(`"${p.name}${v ? ` (${v.name})` : ""}" is out of stock and was removed.`);
      continue;
    }
    let quantity = item.quantity;
    if (quantity > max) {
      quantity = max;
      notices.push(`Only ${max} of "${p.name}${v ? ` (${v.name})` : ""}" available; quantity updated.`);
    }
    const unitPrice = effectivePrice(p, v);
    lines.push({
      key: lineKey(p.id, v?.id ?? null),
      productId: p.id,
      variantId: v?.id ?? null,
      slug: p.slug,
      name: p.name,
      variantName: v?.name ?? null,
      sku: v?.sku || p.sku,
      image: p.images[0] ?? null,
      unitPrice,
      quantity,
      total: unitPrice * quantity,
      maxQuantity: max,
    });
  }

  const subtotal = lines.reduce((s, l) => s + l.total, 0);
  let discount = 0;
  let couponError: string | null = null;
  let appliedCode: string | null = null;
  if (couponCode && lines.length) {
    const res = await checkCoupon(sql, couponCode, subtotal);
    if ("error" in res) couponError = res.error ?? null;
    else {
      discount = res.discount;
      appliedCode = res.coupon.code;
    }
  }

  const afterDiscount = subtotal - discount;
  const free = settings.freeShippingOver != null && afterDiscount >= settings.freeShippingOver;
  const shipping = lines.length === 0 || free ? 0 : settings.shippingFlatRate;

  return {
    lines,
    itemCount: lines.reduce((s, l) => s + l.quantity, 0),
    subtotal,
    couponCode: appliedCode,
    couponError,
    discount,
    shipping,
    total: afterDiscount + shipping,
    freeShippingRemaining:
      settings.freeShippingOver != null && !free && lines.length ? settings.freeShippingOver - afterDiscount : null,
    notices,
  };
}

const EMPTY: CartView = {
  lines: [],
  itemCount: 0,
  subtotal: 0,
  couponCode: null,
  couponError: null,
  discount: 0,
  shipping: 0,
  total: 0,
  freeShippingRemaining: null,
  notices: [],
};

/** The current visitor's cart, for rendering. */
export async function readCart(): Promise<CartView> {
  const id = await getCartId();
  if (!id || !hasDatabase()) return EMPTY;
  const sql = await db();
  const { items, couponCode } = await loadRow(sql, id);
  return items.length ? buildCart(sql, items, couponCode) : EMPTY;
}

// ---- mutations (Server Actions) ---------------------------------------------

async function save(sql: Sql, id: string, items: CartItemRef[], couponCode: string | null) {
  await sql`
    insert into carts (id, items, coupon_code, updated_at)
    values (${id}, ${sql.json(items as never)}, ${couponCode}, now())
    on conflict (id) do update set items = excluded.items, coupon_code = excluded.coupon_code, updated_at = now()
  `;
}

export async function addToCart(productId: number, variantId: number | null, quantity: number) {
  const sql = await db();
  const id = await ensureCartId();
  const products = await loadProducts(sql, [productId]);
  const p = products.get(productId);
  if (!p) throw new CartError("This product is not available.");
  if (p.variants.length && !variantId) throw new CartError("Please choose an option first.");
  const v = variantId ? p.variants.find((x) => x.id === variantId) : null;
  if (variantId && !v) throw new CartError("That option is not available.");

  const { items, couponCode } = await loadRow(sql, id);
  const existing = items.find((i) => i.productId === productId && i.variantId === (variantId ?? null));
  const wanted = (existing?.quantity ?? 0) + Math.max(1, Math.floor(quantity));
  const max = availableStock(p, v);
  const label = `"${p.name}${v ? ` (${v.name})` : ""}"`;
  if (max <= 0) throw new CartError(`${label} is out of stock.`);
  if (wanted > max) {
    throw new CartError(
      existing
        ? `You already have ${existing.quantity} of ${label} in your cart; only ${max} available.`
        : `Only ${max} of ${label} available.`,
    );
  }
  if (existing) existing.quantity = wanted;
  else items.push({ productId, variantId: variantId ?? null, quantity: wanted });
  await save(sql, id, items, couponCode);
}

export async function setQuantity(key: string, quantity: number) {
  const sql = await db();
  const id = await ensureCartId();
  const { items, couponCode } = await loadRow(sql, id);
  const next = items
    .map((i) => (lineKey(i.productId, i.variantId) === key ? { ...i, quantity: Math.floor(quantity) } : i))
    .filter((i) => i.quantity > 0);
  // Cap at available stock.
  const view = await buildCart(sql, next, couponCode);
  const capped = next.map((i) => {
    const line = view.lines.find((l) => l.key === lineKey(i.productId, i.variantId));
    return line ? { ...i, quantity: Math.min(i.quantity, line.maxQuantity) } : i;
  });
  await save(sql, id, capped, couponCode);
}

export async function applyCoupon(code: string) {
  const sql = await db();
  const id = await ensureCartId();
  const { items } = await loadRow(sql, id);
  const view = await buildCart(sql, items, null);
  if (!view.lines.length) throw new CartError("Add something to your cart first.");
  const res = await checkCoupon(sql, code, view.subtotal);
  if ("error" in res) throw new CartError(res.error);
  await save(sql, id, items, res.coupon.code);
  return res.coupon.code;
}

export async function removeCoupon() {
  const sql = await db();
  const id = await ensureCartId();
  const { items } = await loadRow(sql, id);
  await save(sql, id, items, null);
}
