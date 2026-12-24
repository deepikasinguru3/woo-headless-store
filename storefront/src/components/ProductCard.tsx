import Link from "next/link";
import Image from "next/image";
import { Price } from "./Price";
import { decodeEntities } from "@/lib/format";
import type { Product } from "@/lib/woo/types";

export function ProductCard({ product }: { product: Product }) {
  const image = product.images[0];
  return (
    <Link href={`/product/${product.slug}`} className="group block">
      <div className="relative aspect-square overflow-hidden rounded-lg bg-neutral-100">
        {image ? (
          <Image
            src={image.src}
            alt={image.alt || product.name}
            fill
            sizes="(min-width: 1024px) 25vw, (min-width: 640px) 33vw, 50vw"
            className="object-cover transition duration-300 group-hover:scale-105"
          />
        ) : (
          <div className="flex h-full items-center justify-center text-sm text-neutral-400">No image</div>
        )}
        {product.on_sale && (
          <span className="absolute left-2 top-2 rounded bg-accent px-2 py-0.5 text-xs font-medium text-white">
            Sale
          </span>
        )}
        {!product.is_in_stock && (
          <span className="absolute right-2 top-2 rounded bg-neutral-800 px-2 py-0.5 text-xs font-medium text-white">
            Out of stock
          </span>
        )}
      </div>
      <h3 className="mt-3 text-sm font-medium text-neutral-900 group-hover:underline">
        {decodeEntities(product.name)}
      </h3>
      <Price prices={product.prices} className="mt-1 block text-sm text-neutral-700" />
    </Link>
  );
}

export function ProductGrid({ products }: { products: Product[] }) {
  if (!products.length) {
    return <p className="py-16 text-center text-neutral-500">No products found.</p>;
  }
  return (
    <div className="grid grid-cols-2 gap-x-5 gap-y-8 sm:grid-cols-3 lg:grid-cols-4">
      {products.map((p) => (
        <ProductCard key={p.id} product={p} />
      ))}
    </div>
  );
}

export function ProductGridSkeleton({ count = 8 }: { count?: number }) {
  return (
    <div className="grid grid-cols-2 gap-x-5 gap-y-8 sm:grid-cols-3 lg:grid-cols-4">
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="animate-pulse">
          <div className="aspect-square rounded-lg bg-neutral-100" />
          <div className="mt-3 h-4 w-3/4 rounded bg-neutral-100" />
          <div className="mt-2 h-4 w-1/4 rounded bg-neutral-100" />
        </div>
      ))}
    </div>
  );
}
