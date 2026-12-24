import Link from "next/link";
import Image from "next/image";
import { getCategories, getProducts, getSettings } from "@/lib/data/catalog";
import { hasDatabase } from "@/lib/db";
import { ProductGrid } from "@/components/ProductCard";
import { Placeholder } from "@/components/Placeholder";

export default async function HomePage() {
  const [latest, featured, onSale, categories, settings] = await Promise.all([
    getProducts({ perPage: 8, sort: "latest" }),
    getProducts({ perPage: 4, featured: true }),
    getProducts({ perPage: 4, onSale: true }),
    getCategories(),
    getSettings(),
  ]);

  if (!hasDatabase() || (latest.total === 0 && categories.length === 0)) {
    return (
      <div className="mx-auto max-w-xl py-20 text-center">
        <h1 className="text-3xl font-semibold">Welcome to {settings.storeName}</h1>
        <p className="mt-3 text-neutral-600">
          {hasDatabase()
            ? "There are no products yet. If you're the owner, add some in the admin portal."
            : "The store isn't connected to a database yet. Add a Neon database in Vercel (Storage tab) and redeploy."}
        </p>
        <Link href={hasDatabase() ? "/setup" : "/"} className="btn mt-8">
          {hasDatabase() ? "Set up the store" : "Reload"}
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-16">
      <section className="rounded-2xl bg-brand px-8 py-16 text-white">
        <h1 className="max-w-xl text-4xl font-semibold tracking-tight">New arrivals are in</h1>
        <p className="mt-3 max-w-lg text-white/80">Browse the latest products from {settings.storeName}.</p>
        <Link href="/shop" className="mt-6 inline-block rounded-md bg-white px-5 py-2.5 text-sm font-medium text-brand">
          Shop now
        </Link>
      </section>

      {categories.length > 0 && (
        <section>
          <h2 className="mb-6 text-2xl font-semibold">Shop by category</h2>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
            {categories
              .filter((c) => c.parentId === null)
              .slice(0, 6)
              .map((c) => (
                <Link key={c.id} href={`/category/${c.slug}`} className="group overflow-hidden rounded-lg border border-neutral-200">
                  <div className="relative aspect-[4/3] bg-neutral-100">
                    {c.imageUrl ? (
                      <Image src={c.imageUrl} alt={c.name} fill sizes="200px" className="object-cover" />
                    ) : (
                      <Placeholder name={c.name} />
                    )}
                  </div>
                  <div className="p-3 text-sm">
                    <span className="font-medium group-hover:underline">{c.name}</span>
                    <span className="ml-1 text-neutral-500">({c.productCount})</span>
                  </div>
                </Link>
              ))}
          </div>
        </section>
      )}

      {featured.items.length > 0 && (
        <section>
          <h2 className="mb-6 text-2xl font-semibold">Featured</h2>
          <ProductGrid products={featured.items} />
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
