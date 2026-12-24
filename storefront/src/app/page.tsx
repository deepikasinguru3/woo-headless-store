import Link from "next/link";
import Image from "next/image";
import { getCategories, getProducts, hasWordPress } from "@/lib/woo/store-api";
import { ProductGrid } from "@/components/ProductCard";
import { decodeEntities } from "@/lib/format";

export default async function HomePage() {
  const [latest, onSale, categories] = await Promise.all([
    getProducts({ perPage: 8, sort: "latest" }),
    getProducts({ perPage: 4, onSale: true }),
    getCategories(),
  ]);

  if (!hasWordPress()) {
    return (
      <div className="mx-auto max-w-xl py-20 text-center">
        <h1 className="text-3xl font-semibold">Store coming soon</h1>
        <p className="mt-3 text-neutral-600">
          The storefront is deployed but not connected to WordPress yet. Set WORDPRESS_URL and the WooCommerce
          keys in the hosting settings (Vercel → Settings → Environment Variables), then redeploy.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-16">
      <section className="rounded-2xl bg-brand px-8 py-16 text-white">
        <h1 className="max-w-xl text-4xl font-semibold tracking-tight">New arrivals are in</h1>
        <p className="mt-3 max-w-lg text-white/80">Browse the latest products, updated straight from our store.</p>
        <Link href="/shop" className="mt-6 inline-block rounded-md bg-white px-5 py-2.5 text-sm font-medium text-brand">
          Shop now
        </Link>
      </section>

      {categories.length > 0 && (
        <section>
          <h2 className="mb-6 text-2xl font-semibold">Shop by category</h2>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
            {categories
              .filter((c) => c.parent === 0)
              .slice(0, 6)
              .map((c) => (
                <Link
                  key={c.id}
                  href={`/category/${c.slug}`}
                  className="group overflow-hidden rounded-lg border border-neutral-200"
                >
                  <div className="relative aspect-[4/3] bg-neutral-100">
                    {c.image && (
                      <Image src={c.image.src} alt={c.image.alt || c.name} fill sizes="200px" className="object-cover" />
                    )}
                  </div>
                  <div className="p-3 text-sm">
                    <span className="font-medium group-hover:underline">{decodeEntities(c.name)}</span>
                    <span className="ml-1 text-neutral-500">({c.count})</span>
                  </div>
                </Link>
              ))}
          </div>
        </section>
      )}

      <section>
        <div className="mb-6 flex items-baseline justify-between">
          <h2 className="text-2xl font-semibold">Latest products</h2>
          <Link href="/shop" className="text-sm text-brand hover:underline">
            View all
          </Link>
        </div>
        <ProductGrid products={latest.items} />
      </section>

      {onSale.items.length > 0 && (
        <section>
          <h2 className="mb-6 text-2xl font-semibold">On sale</h2>
          <ProductGrid products={onSale.items} />
        </section>
      )}
    </div>
  );
}
