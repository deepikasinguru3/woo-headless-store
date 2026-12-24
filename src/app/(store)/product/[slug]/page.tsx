import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { getProductBySlug, getProducts } from "@/lib/data/catalog";
import { ProductGallery } from "@/components/ProductGallery";
import { AddToCart } from "@/components/AddToCart";
import { Price, priceInfo, ProductGrid } from "@/components/ProductCard";
import type { Product } from "@/lib/types";

export async function generateMetadata(props: PageProps<"/product/[slug]">): Promise<Metadata> {
  const { slug } = await props.params;
  const p = await getProductBySlug(slug);
  if (!p) return { title: "Product not found" };
  return {
    title: p.name,
    description: (p.shortDescription || p.description).slice(0, 160),
    openGraph: { images: p.images[0] ? [p.images[0]] : [] },
  };
}

export default function ProductPage(props: PageProps<"/product/[slug]">) {
  return (
    <Suspense fallback={<div className="h-[600px] animate-pulse rounded-xl bg-neutral-50" />}>
      <Content params={props.params} />
    </Suspense>
  );
}

/** Descriptions are plain text; blank lines become paragraphs. */
function Paragraphs({ text, className }: { text: string; className?: string }) {
  return (
    <div className={className}>
      {text
        .split(/\n\s*\n/)
        .filter(Boolean)
        .map((para, i) => (
          <p key={i} className="mb-3 whitespace-pre-line leading-relaxed">
            {para}
          </p>
        ))}
    </div>
  );
}

async function Content({ params }: Pick<PageProps<"/product/[slug]">, "params">) {
  const { slug } = await params;
  const product = await getProductBySlug(slug);
  if (!product) notFound();
  const { inStock } = priceInfo(product);
  const totalStock = product.variants.length ? product.variants.reduce((s, v) => s + v.stock, 0) : product.stock;

  return (
    <div>
      <JsonLd product={product} />
      <nav className="mb-6 text-sm text-neutral-500">
        <Link href="/shop" className="hover:underline">
          Shop
        </Link>
        {product.categorySlug && (
          <>
            {" / "}
            <Link href={`/category/${product.categorySlug}`} className="hover:underline">
              {product.categoryName}
            </Link>
          </>
        )}
      </nav>

      <div className="grid gap-10 lg:grid-cols-2">
        <ProductGallery images={product.images} name={product.name} />
        <div>
          <h1 className="text-3xl font-semibold tracking-tight">{product.name}</h1>
          <Price product={product} className="mt-3 block text-2xl" />
          <p className={`mt-3 text-sm ${inStock ? "text-green-700" : "text-red-700"}`}>
            {!inStock ? "Out of stock" : product.manageStock && totalStock <= 5 ? `In stock · only ${totalStock} left` : "In stock"}
          </p>
          {product.shortDescription && <Paragraphs text={product.shortDescription} className="mt-5 text-neutral-700" />}
          <div className="mt-8">
            <AddToCart product={product} />
          </div>
          {product.sku && <p className="mt-8 text-xs text-neutral-500">SKU: {product.sku}</p>}
        </div>
      </div>

      {product.description && (
        <section className="mt-16 max-w-3xl">
          <h2 className="mb-4 text-xl font-semibold">Description</h2>
          <Paragraphs text={product.description} className="text-neutral-700" />
        </section>
      )}

      {product.categoryId && <Related categoryId={product.categoryId} excludeId={product.id} />}
    </div>
  );
}

async function Related({ categoryId, excludeId }: { categoryId: number; excludeId: number }) {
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

function JsonLd({ product }: { product: Product }) {
  const { min, inStock } = priceInfo(product);
  const data = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: product.name,
    sku: product.sku || undefined,
    image: product.images,
    description: (product.shortDescription || product.description).slice(0, 500),
    offers: {
      "@type": "Offer",
      priceCurrency: process.env.NEXT_PUBLIC_CURRENCY || "INR",
      price: (min / 100).toFixed(2),
      availability: inStock ? "https://schema.org/InStock" : "https://schema.org/OutOfStock",
    },
  };
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\\u003c") }} />;
}
