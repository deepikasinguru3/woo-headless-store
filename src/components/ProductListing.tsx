import { Suspense } from "react";
import { getProducts, type ProductSort } from "@/lib/data/catalog";
import { ProductGrid, ProductGridSkeleton } from "./ProductCard";
import { Pagination } from "./Pagination";
import { SortSelect } from "./SortSelect";

export type ListingSearchParams = Promise<{ [key: string]: string | string[] | undefined }>;
const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

export function ProductListing(props: { searchParams: ListingSearchParams; basePath: string; categoryId?: number }) {
  return (
    <>
      <div className="mb-6 flex justify-end">
        <Suspense>
          <SortSelect />
        </Suspense>
      </div>
      <Suspense fallback={<ProductGridSkeleton />}>
        <Results {...props} />
      </Suspense>
    </>
  );
}

async function Results({ searchParams, basePath, categoryId }: { searchParams: ListingSearchParams; basePath: string; categoryId?: number }) {
  const sp = await searchParams;
  const page = Math.max(1, Number(first(sp.page)) || 1);
  const sort = (first(sp.sort) as ProductSort) || "latest";
  const q = first(sp.q)?.trim() || undefined;
  const result = await getProducts({ page, sort, search: q, categoryId, perPage: 12 });

  return (
    <>
      {q && (
        <p className="mb-6 text-sm text-neutral-600">
          {result.total} result{result.total === 1 ? "" : "s"} for “{q}”
        </p>
      )}
      <ProductGrid products={result.items} />
      <Pagination page={page} totalPages={result.totalPages} basePath={basePath} params={{ sort: first(sp.sort), q }} />
    </>
  );
}
