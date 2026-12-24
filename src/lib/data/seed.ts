import "server-only";
import { db } from "@/lib/db";

/** Sample catalog used by /setup when "Add sample products" is ticked. Safe to run once on an empty store. */
export async function seedSampleData() {
  const sql = await db();
  const [{ count }] = await sql`select count(*)::int as count from products`;
  if (count > 0) return;

  const cat = async (name: string, slug: string, description: string, sort: number) =>
    (
      await sql`insert into categories (name, slug, description, sort) values (${name}, ${slug}, ${description}, ${sort})
                on conflict (slug) do update set name = excluded.name returning id`
    )[0].id as number;

  const clothing = await cat("Clothing", "clothing", "Everyday essentials in natural fabrics.", 1);
  const accessories = await cat("Accessories", "accessories", "Small things that make a difference.", 2);
  const home = await cat("Home", "home", "Pieces for a calmer home.", 3);

  const product = async (p: {
    name: string;
    slug: string;
    price: number;
    sale?: number;
    stock: number;
    category: number;
    short: string;
    featured?: boolean;
  }) =>
    (
      await sql`
        insert into products (name, slug, short_description, description, price, sale_price, sku, stock, category_id, featured)
        values (${p.name}, ${p.slug}, ${p.short}, ${`${p.short}\n\nEdit this product in the admin portal under Products.`},
                ${p.price}, ${p.sale ?? null}, ${p.slug.toUpperCase().slice(0, 12)}, ${p.stock}, ${p.category}, ${p.featured ?? false})
        returning id`
    )[0].id as number;

  await product({ name: "Canvas Tote Bag", slug: "canvas-tote-bag", price: 79900, stock: 40, category: accessories, short: "Sturdy everyday tote in natural canvas.", featured: true });
  await product({ name: "Leather Wallet", slug: "leather-wallet", price: 149900, sale: 119900, stock: 15, category: accessories, short: "Slim bifold wallet in full-grain leather." });
  await product({ name: "Ceramic Mug", slug: "ceramic-mug", price: 49900, stock: 60, category: home, short: "Stoneware mug, 350 ml, dishwasher safe.", featured: true });
  await product({ name: "Linen Cushion Cover", slug: "linen-cushion-cover", price: 89900, stock: 3, category: home, short: "Washed linen cover, 45 × 45 cm." });
  await product({ name: "Wool Beanie", slug: "wool-beanie", price: 99900, stock: 0, category: clothing, short: "Soft merino beanie. Currently out of stock." });

  const tee = await product({ name: "Organic Cotton T-Shirt", slug: "organic-cotton-t-shirt", price: 89900, stock: 0, category: clothing, short: "Classic crew-neck tee in organic cotton.", featured: true });
  let sort = 0;
  for (const size of ["S", "M", "L", "XL"]) {
    await sql`insert into product_variants (product_id, name, sku, stock, sort)
              values (${tee}, ${size}, ${`TEE-${size}`}, ${10}, ${sort++})`;
  }

  await sql`insert into coupons (code, type, amount) values ('SAVE10', 'percent', 10) on conflict (code) do nothing`;
}
