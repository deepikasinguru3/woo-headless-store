import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { getProductBySlug, getProducts } from "@/lib/woo/store-api";
import { ProductGallery } from "@/components/ProductGallery";
import { AddToCart } from "@/components/AddToCart";
import { Price } from "@/components/Price";
import { ProductGrid } from "@/components/ProductCard";
import { decodeEntities } from "@/lib/format";
import type { Product } from "@/lib/woo/types";

const plain = (html: string) => decodeEntities(html.replace(/<[^>]*>/g, "")).trim();

export async function generateMetadata(props: PageProps<"/product/[slug]">): Promise<Metadata> {
  const { slug } = await props.params;
  const product = await getProductBySlug(slug);
  if (!product) return { title: "Product not found" };
  return {
    title: decodeEntities(product.name),
    description: plain(product.short_description || product.description).slice(0, 160),
    openGraph: { images: product.images[0] ? [product.images[0].src] : [] },
  };
}

export default function ProductPage(props: PageProps<"/product/[slug]">) {
  return (
    <Suspense fallback={<div className="h-[600px] animate-pulse rounded-xl bg-neutral-50" />}>
      <ProductContent params={props.params} />
    </Suspense>
  );
}

async function ProductContent({ params }: Pick<PageProps<"/product/[slug]">, "params">) {
  const { slug } = await params;
  const product = await getProductBySlug(slug);
  if (!product) notFound();

  const category = product.categories[0];

  return (
    <div>
      <ProductJsonLd product={product} />
      <nav className="mb-6 text-sm text-neutral-500">
        <Link href="/shop" className="hover:underline">
          Shop
        </Link>
        {category && (
          <>
            {" / "}
            <Link href={`/category/${category.slug}`} className="hover:underline">
              {decodeEntities(category.name)}
            </Link>
          </>
        )}
      </nav>

      <div className="grid gap-10 lg:grid-cols-2">
        <ProductGallery images={product.images} name={product.name} />

        <div>
          <h1 className="text-3xl font-semibold tracking-tight">{decodeEntities(product.name)}</h1>
          <Price prices={product.prices} className="mt-3 block text-2xl" />

          <p
            className={`mt-3 text-sm ${product.is_in_stock ? "text-green-700" : "text-red-700"}`}
          >
            {product.stock_availability.text ||
              (product.is_in_stock ? "In stock" : "Out of stock")}
            {product.low_stock_remaining != null && product.is_in_stock && ` · only ${product.low_stock_remaining} left`}
          </p>

          {product.short_description && (
            <div
              className="prose-woo mt-5 text-neutral-700"
              dangerouslySetInnerHTML={{ __html: product.short_description }}
            />
          )}

          <div className="mt-8">
            <AddToCart product={product} />
          </div>

          {product.sku && <p className="mt-8 text-xs text-neutral-500">SKU: {product.sku}</p>}
        </div>
      </div>

      {product.description && (
        <section className="mt-16 max-w-3xl">
          <h2 className="mb-4 text-xl font-semibold">Description</h2>
          <div className="prose-woo text-neutral-700" dangerouslySetInnerHTML={{ __html: product.description }} />
        </section>
      )}

      {category && <RelatedProducts categoryId={category.id} excludeId={product.id} />}
    </div>
  );
}

async function RelatedProducts({ categoryId, excludeId }: { categoryId: number; excludeId: number }) {
  const { items } = await getProducts({ categoryId, perPage: 5, sort: "popularity" });
  const related = items.filter((p) => p.id !== excludeId).slice(0, 4);
  if (!related.length) return null;
  return (
    <section className="mt-16">
      <h2 className="mb-6 text-xl font-semibold">You may also like</h2>
      <ProductGrid products={related} />
    </section>
  );
}

function ProductJsonLd({ product }: { product: Product }) {
  const minor = product.prices.currency_minor_unit;
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: decodeEntities(product.name),
    sku: product.sku || undefined,
    image: product.images.map((i) => i.src),
    description: plain(product.short_description || product.description).slice(0, 500),
    offers: {
      "@type": "Offer",
      priceCurrency: product.prices.currency_code,
      price: (Number(product.prices.price) / 10 ** minor).toFixed(minor),
      availability: product.is_in_stock ? "https://schema.org/InStock" : "https://schema.org/OutOfStock",
    },
  };
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }}
    />
  );
}
