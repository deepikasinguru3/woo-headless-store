import "server-only";
import { db } from "@/lib/db";
import { toProduct, toVariant } from "./catalog";
import { toOrder } from "./orders";
import { toUser } from "./users";
import type { Category, Coupon, Order, Paginated, Product, User } from "@/lib/types";

/**
 * Admin portal reads and writes. Never cached: admins always see live data.
 * Every caller must check requireAdmin() first (see app/admin/actions.ts).
 */

type Sql = Awaited<ReturnType<typeof db>>;
const PER_PAGE = 20;

// ---- Dashboard ---------------------------------------------------------------

export async function dashboardStats(lowStockThreshold: number) {
  const sql = await db();
  const [totals] = await sql`
    select
      coalesce(sum(total) filter (where status not in ('cancelled','refunded')), 0)::int as revenue,
      coalesce(sum(total) filter (where status not in ('cancelled','refunded') and created_at > now() - interval '30 days'), 0)::int as revenue30,
      count(*)::int as orders,
      count(*) filter (where status = 'processing')::int as processing,
      count(*) filter (where created_at > now() - interval '30 days')::int as orders30
    from orders`;
  const [counts] = await sql`
    select (select count(*)::int from products) as products,
           (select count(*)::int from users where role = 'customer') as customers`;
  const lowStock = await sql`
    select p.id, p.name, null::text as variant, p.stock from products p
    where p.manage_stock and not exists (select 1 from product_variants v where v.product_id = p.id) and p.stock <= ${lowStockThreshold}
    union all
    select p.id, p.name, v.name as variant, v.stock from product_variants v join products p on p.id = v.product_id
    where p.manage_stock and v.stock <= ${lowStockThreshold}
    order by stock asc limit 10`;
  const recent = await sql`select * from orders order by created_at desc limit 8`;
  return {
    ...totals,
    ...counts,
    lowStock: lowStock.map((r) => ({ id: r.id as number, name: r.name as string, variant: r.variant as string | null, stock: r.stock as number })),
    recent: recent.map(toOrder),
  } as {
    revenue: number;
    revenue30: number;
    orders: number;
    processing: number;
    orders30: number;
    products: number;
    customers: number;
    lowStock: { id: number; name: string; variant: string | null; stock: number }[];
    recent: Order[];
  };
}

// ---- Products ----------------------------------------------------------------

export async function listProducts(q: { search?: string; status?: string; categoryId?: number; page?: number }): Promise<Paginated<Product>> {
  const sql = await db();
  const page = Math.max(1, q.page ?? 1);
  const search = q.search?.trim() ? `%${q.search.trim()}%` : null;
  const where = sql`true
    ${search ? sql`and (p.name ilike ${search} or p.sku ilike ${search})` : sql``}
    ${q.status ? sql`and p.status = ${q.status}` : sql``}
    ${q.categoryId ? sql`and p.category_id = ${q.categoryId}` : sql``}`;
  const [{ count }] = await sql`select count(*)::int as count from products p where ${where}`;
  const rows = await sql`
    select p.*, c.name as category_name, c.slug as category_slug
    from products p left join categories c on c.id = p.category_id
    where ${where} order by p.updated_at desc, p.id desc
    limit ${PER_PAGE} offset ${(page - 1) * PER_PAGE}`;
  const variants = await allVariants(sql, rows.map((r) => r.id));
  return { items: rows.map((r) => toProduct(r, variants.get(r.id))), total: count, totalPages: Math.max(1, Math.ceil(count / PER_PAGE)) };
}

async function allVariants(sql: Sql, ids: number[]) {
  const map = new Map<number, ReturnType<typeof toVariant>[]>();
  if (!ids.length) return map;
  const rows = await sql`select * from product_variants where product_id = any(${ids}) order by sort, id`;
  for (const r of rows) map.set(r.productId, [...(map.get(r.productId) ?? []), toVariant(r)]);
  return map;
}

export async function getProductById(id: number): Promise<Product | null> {
  if (!Number.isInteger(id)) return null;
  const sql = await db();
  const [row] = await sql`select * from products where id = ${id}`;
  if (!row) return null;
  return toProduct(row, (await allVariants(sql, [id])).get(id));
}

export interface ProductInput {
  name: string;
  slug: string;
  shortDescription: string;
  description: string;
  price: number;
  salePrice: number | null;
  sku: string;
  stock: number;
  manageStock: boolean;
  status: "published" | "draft";
  featured: boolean;
  categoryId: number | null;
  images: string[];
  variants: { id: number | null; name: string; sku: string; price: number | null; stock: number }[];
}

export class AdminError extends Error {}

export async function saveProduct(id: number | null, input: ProductInput): Promise<number> {
  const sql = await db();
  return sql.begin(async (tx) => {
    const [clash] = await tx`select id from products where slug = ${input.slug} and id <> ${id ?? 0}`;
    if (clash) throw new AdminError(`Another product already uses the URL "${input.slug}". Change the slug.`);

    const values = {
      name: input.name,
      slug: input.slug,
      shortDescription: input.shortDescription,
      description: input.description,
      price: input.price,
      salePrice: input.salePrice,
      sku: input.sku,
      stock: input.stock,
      manageStock: input.manageStock,
      status: input.status,
      featured: input.featured,
      categoryId: input.categoryId,
    };
    let productId = id;
    if (productId) {
      await tx`update products set ${tx(values)}, images = ${tx.json(input.images)}, updated_at = now() where id = ${productId}`;
    } else {
      const [row] = await tx`insert into products ${tx(values)} returning id`;
      productId = row.id as number;
      await tx`update products set images = ${tx.json(input.images)} where id = ${productId}`;
    }

    // Sync variants: update kept ones, add new ones, delete removed ones.
    const keep = input.variants.filter((v) => v.id).map((v) => v.id as number);
    await tx`delete from product_variants where product_id = ${productId} ${keep.length ? tx`and id <> all(${keep})` : tx``}`;
    let sort = 0;
    for (const v of input.variants) {
      if (v.id) {
        await tx`update product_variants set name = ${v.name}, sku = ${v.sku}, price = ${v.price}, stock = ${v.stock}, sort = ${sort++}
                 where id = ${v.id} and product_id = ${productId}`;
      } else {
        await tx`insert into product_variants (product_id, name, sku, price, stock, sort)
                 values (${productId}, ${v.name}, ${v.sku}, ${v.price}, ${v.stock}, ${sort++})`;
      }
    }
    return productId as number;
  });
}

export async function deleteProduct(id: number) {
  const sql = await db();
  await sql`delete from products where id = ${id}`;
}

export async function setStock(kind: "product" | "variant", id: number, stock: number) {
  const sql = await db();
  if (kind === "variant") await sql`update product_variants set stock = ${stock} where id = ${id}`;
  else await sql`update products set stock = ${stock}, updated_at = now() where id = ${id}`;
}

export async function inventory() {
  const sql = await db();
  const products = await sql`select id, name, sku, stock, manage_stock, status from products order by name`;
  const variants = await allVariants(sql, products.map((p) => p.id));
  return products.map((p) => ({
    id: p.id as number,
    name: p.name as string,
    sku: p.sku as string,
    stock: p.stock as number,
    manageStock: p.manageStock as boolean,
    status: p.status as string,
    variants: variants.get(p.id) ?? [],
  }));
}

// ---- Categories --------------------------------------------------------------

export async function listCategories(): Promise<Category[]> {
  const sql = await db();
  const rows = await sql`
    select c.*, (select count(*)::int from products p where p.category_id = c.id) as product_count
    from categories c order by c.sort, c.name`;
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

export async function saveCategory(
  id: number | null,
  c: { name: string; slug: string; description: string; imageUrl: string | null; parentId: number | null; sort: number },
) {
  const sql = await db();
  const [clash] = await sql`select id from categories where slug = ${c.slug} and id <> ${id ?? 0}`;
  if (clash) throw new AdminError(`Another category already uses the URL "${c.slug}".`);
  if (id && c.parentId === id) throw new AdminError("A category can't be its own parent.");
  if (id) await sql`update categories set ${sql(c)} where id = ${id}`;
  else await sql`insert into categories ${sql(c)}`;
}

export async function deleteCategory(id: number) {
  const sql = await db();
  await sql`delete from categories where id = ${id}`; // products keep existing, uncategorised
}

// ---- Orders ------------------------------------------------------------------

export async function listOrders(q: { status?: string; search?: string; page?: number }): Promise<Paginated<Order>> {
  const sql = await db();
  const page = Math.max(1, q.page ?? 1);
  const s = q.search?.trim();
  const where = sql`true
    ${q.status ? sql`and status = ${q.status}` : sql``}
    ${s ? (/^\d+$/.test(s) ? sql`and id = ${Number(s)}` : sql`and (email ilike ${`%${s}%`} or billing->>'last_name' ilike ${`%${s}%`} or billing->>'first_name' ilike ${`%${s}%`})`) : sql``}`;
  const [{ count }] = await sql`select count(*)::int as count from orders where ${where}`;
  const rows = await sql`select * from orders where ${where} order by created_at desc limit ${PER_PAGE} offset ${(page - 1) * PER_PAGE}`;
  return { items: rows.map(toOrder), total: count, totalPages: Math.max(1, Math.ceil(count / PER_PAGE)) };
}

// ---- Customers ---------------------------------------------------------------

export async function listCustomers(q: { search?: string; page?: number }) {
  const sql = await db();
  const page = Math.max(1, q.page ?? 1);
  const s = q.search?.trim() ? `%${q.search.trim()}%` : null;
  const where = sql`u.role = 'customer' ${s ? sql`and (u.email ilike ${s} or u.first_name ilike ${s} or u.last_name ilike ${s})` : sql``}`;
  const [{ count }] = await sql`select count(*)::int as count from users u where ${where}`;
  const rows = await sql`
    select u.*,
      (select count(*)::int from orders o where o.user_id = u.id) as order_count,
      (select coalesce(sum(total),0)::int from orders o where o.user_id = u.id and o.status not in ('cancelled','refunded')) as total_spent
    from users u where ${where} order by u.created_at desc limit ${PER_PAGE} offset ${(page - 1) * PER_PAGE}`;
  return {
    items: rows.map((r) => ({ ...toUser(r), orderCount: r.orderCount as number, totalSpent: r.totalSpent as number })),
    total: count,
    totalPages: Math.max(1, Math.ceil(count / PER_PAGE)),
  };
}

export async function getCustomer(id: number): Promise<(User & { orders: Order[] }) | null> {
  if (!Number.isInteger(id)) return null;
  const sql = await db();
  const [row] = await sql`select * from users where id = ${id}`;
  if (!row) return null;
  const orders = await sql`select * from orders where user_id = ${id} or (user_id is null and email = ${row.email}) order by created_at desc`;
  return { ...toUser(row), orders: orders.map(toOrder) };
}

// ---- Coupons -----------------------------------------------------------------

export async function listCoupons(): Promise<Coupon[]> {
  const sql = await db();
  const rows = await sql`select * from coupons order by created_at desc`;
  return rows.map((r) => ({
    id: r.id,
    code: r.code,
    type: r.type,
    amount: r.amount,
    minSubtotal: r.minSubtotal,
    maxUses: r.maxUses,
    usageCount: r.usageCount,
    expiresAt: r.expiresAt ? new Date(r.expiresAt).toISOString() : null,
    active: r.active,
  }));
}

export async function createCoupon(c: { code: string; type: "percent" | "fixed"; amount: number; minSubtotal: number; maxUses: number | null; expiresAt: string | null }) {
  const sql = await db();
  const rows = await sql`
    insert into coupons (code, type, amount, min_subtotal, max_uses, expires_at)
    values (${c.code}, ${c.type}, ${c.amount}, ${c.minSubtotal}, ${c.maxUses}, ${c.expiresAt})
    on conflict (code) do nothing returning id`;
  if (!rows.length) throw new AdminError(`A coupon with code ${c.code} already exists.`);
}

export async function setCouponActive(id: number, active: boolean) {
  const sql = await db();
  await sql`update coupons set active = ${active} where id = ${id}`;
}

export async function deleteCoupon(id: number) {
  const sql = await db();
  await sql`delete from coupons where id = ${id}`;
}

// ---- Settings ----------------------------------------------------------------

export async function saveSettings(value: Record<string, unknown>) {
  const sql = await db();
  await sql`insert into settings (key, value) values ('store', ${sql.json(value as never)})
            on conflict (key) do update set value = settings.value || excluded.value`;
}
