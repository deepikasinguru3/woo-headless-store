import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { db, hasDatabase } from "@/lib/db";
import type { Category, Paginated, Product, Settings, Variant } from "@/lib/types";

/**
 * Storefront catalog reads. Cached with `use cache` and tagged, so admin edits
 * refresh them instantly (see updateTag calls in app/admin/actions.ts).
 */

const iso = (d: unknown) => (d instanceof Date ? d.toISOString() : String(d ?? ""));

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function toProduct(r: any, variants: Variant[] = []): Product {
  return {
    id: r.id,
    name: r.name,
    slug: r.slug,
    shortDescription: r.shortDescription,
    description: r.description,
    price: r.price,
    salePrice: r.salePrice,
    sku: r.sku,
    stock: r.stock,
    manageStock: r.manageStock,
    status: r.status,
    featured: r.featured,
    categoryId: r.categoryId,
    categoryName: r.categoryName ?? null,
    categorySlug: r.categorySlug ?? null,
    images: Array.isArray(r.images) ? r.images : [],
    salesCount: r.salesCount,
    createdAt: iso(r.createdAt),
    variants,
  };
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function toVariant(r: any): Variant {
  return { id: r.id, productId: r.productId, name: r.name, sku: r.sku, price: r.price, stock: r.stock, sort: r.sort };
}

export async function variantsFor(ids: number[]): Promise<Map<number, Variant[]>> {
  const map = new Map<number, Variant[]>();
  if (!ids.length) return map;
  const sql = await db();
  const rows = await sql`select * from product_variants where product_id = any(${ids}) order by sort, id`;
  for (const r of rows) {
    const v = toVariant(r);
    map.set(v.productId, [...(map.get(v.productId) ?? []), v]);
  }
  return map;
}

// ---------------------------------------------------------------------------

export type ProductSort = "latest" | "price-asc" | "price-desc" | "popularity" | "title";

export interface ProductQuery {
  page?: number;
  perPage?: number;
  categoryId?: number;
  search?: string;
  sort?: ProductSort;
  onSale?: boolean;
  featured?: boolean;
}

export async function getProducts(q: ProductQuery = {}): Promise<Paginated<Product>> {
  "use cache";
  cacheLife("hours");
  cacheTag("products");
  if (!hasDatabase()) return { items: [], total: 0, totalPages: 1 };

  const sql = await db();
  const perPage = q.perPage ?? 12;
  const page = Math.max(1, q.page ?? 1);
  const search = q.search?.trim() ? `%${q.search.trim()}%` : null;

  const categoryIds = q.categoryId
    ? [q.categoryId, ...(await sql`select id from categories where parent_id = ${q.categoryId}`).map((r) => r.id)]
    : null;

  const where = sql`
    p.status = 'published'
    ${categoryIds ? sql`and p.category_id = any(${categoryIds})` : sql``}
    ${search ? sql`and (p.name ilike ${search} or p.sku ilike ${search} or p.short_description ilike ${search})` : sql``}
    ${q.onSale ? sql`and p.sale_price is not null and p.sale_price < p.price` : sql``}
    ${q.featured ? sql`and p.featured` : sql``}
  `;

  const order = {
    latest: sql`p.created_at desc, p.id desc`,
    "price-asc": sql`coalesce(p.sale_price, p.price) asc, p.id`,
    "price-desc": sql`coalesce(p.sale_price, p.price) desc, p.id`,
    popularity: sql`p.sales_count desc, p.id desc`,
    title: sql`p.name asc`,
  }[q.sort ?? "latest"] ?? sql`p.created_at desc`;

  const [{ count }] = await sql`select count(*)::int as count from products p where ${where}`;
  const rows = await sql`
    select p.*, c.name as category_name, c.slug as category_slug
    from products p left join categories c on c.id = p.category_id
    where ${where}
    order by ${order}
    limit ${perPage} offset ${(page - 1) * perPage}
  `;
  const variants = await variantsFor(rows.map((r) => r.id));
  return {
    items: rows.map((r) => toProduct(r, variants.get(r.id))),
    total: count,
    totalPages: Math.max(1, Math.ceil(count / perPage)),
  };
}

export async function getProductBySlug(slug: string): Promise<Product | null> {
  "use cache";
  cacheLife("hours");
  cacheTag("products");
  if (!hasDatabase()) return null;

  const sql = await db();
  const [row] = await sql`
    select p.*, c.name as category_name, c.slug as category_slug
    from products p left join categories c on c.id = p.category_id
    where p.slug = ${slug} and p.status = 'published'
  `;
  if (!row) return null;
  const variants = await variantsFor([row.id]);
  return toProduct(row, variants.get(row.id));
}

export async function getCategories(): Promise<Category[]> {
  "use cache";
  cacheLife("hours");
  cacheTag("categories", "products");
  if (!hasDatabase()) return [];

  const sql = await db();
  const rows = await sql`
    select c.*, (
      select count(*)::int from products p
      where p.status = 'published' and (p.category_id = c.id or p.category_id in (select id from categories ch where ch.parent_id = c.id))
    ) as product_count
    from categories c
    order by c.sort, c.name
  `;
  return rows.map((r) => ({
    id: r.id,
    name: r.name,
    slug: r.slug,
    description: r.description,
    imageUrl: r.imageUrl,
    parentId: r.parentId,
    sort: r.sort,
    productCount: r.productCount,
  }));
}

export async function getCategoryBySlug(slug: string) {
  return (await getCategories()).find((c) => c.slug === slug) ?? null;
}

// ---------------------------------------------------------------------------

export const DEFAULT_SETTINGS: Settings = {
  storeName: process.env.NEXT_PUBLIC_STORE_NAME || "My Store",
  shippingFlatRate: 5000, // ₹50.00
  freeShippingOver: 99900, // free shipping from ₹999
  lowStockThreshold: 5,
};

export async function getSettings(): Promise<Settings> {
  "use cache";
  cacheLife("hours");
  cacheTag("settings");
  if (!hasDatabase()) return DEFAULT_SETTINGS;
  const sql = await db();
  const [row] = await sql`select value from settings where key = 'store'`;
  return { ...DEFAULT_SETTINGS, ...(row?.value ?? {}) };
}
