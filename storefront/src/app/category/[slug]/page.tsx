import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { getCategories, getCategoryBySlug } from "@/lib/woo/store-api";
import { ProductListing } from "@/components/ProductListing";
import { ProductGridSkeleton } from "@/components/ProductCard";
import { decodeEntities } from "@/lib/format";

export async function generateMetadata(props: PageProps<"/category/[slug]">): Promise<Metadata> {
  const { slug } = await props.params;
  const category = await getCategoryBySlug(slug);
  return category
    ? { title: decodeEntities(category.name), description: category.description.replace(/<[^>]*>/g, "").slice(0, 160) }
    : { title: "Category not found" };
}

export default function CategoryPage(props: PageProps<"/category/[slug]">) {
  return (
    <Suspense fallback={<ProductGridSkeleton />}>
      <CategoryContent params={props.params} searchParams={props.searchParams} />
    </Suspense>
  );
}

async function CategoryContent({
  params,
  searchParams,
}: Pick<PageProps<"/category/[slug]">, "params" | "searchParams">) {
  const { slug } = await params;
  const category = await getCategoryBySlug(slug);
  if (!category) notFound();

  const subcategories = (await getCategories()).filter((c) => c.parent === category.id);

  return (
    <div>
      <nav className="mb-2 text-sm text-neutral-500">
        <Link href="/shop" className="hover:underline">
          Shop
        </Link>{" "}
        / {decodeEntities(category.name)}
      </nav>
      <h1 className="text-3xl font-semibold tracking-tight">{decodeEntities(category.name)}</h1>
      {category.description && (
        <div
          className="prose-woo mt-2 max-w-2xl text-neutral-600"
          dangerouslySetInnerHTML={{ __html: category.description }}
        />
      )}
      {subcategories.length > 0 && (
        <div className="mt-4 flex flex-wrap gap-2">
          {subcategories.map((c) => (
            <Link key={c.id} href={`/category/${c.slug}`} className="btn-secondary">
              {decodeEntities(c.name)}
            </Link>
          ))}
        </div>
      )}
      <ProductListing searchParams={searchParams} basePath={`/category/${slug}`} categoryId={category.id} />
    </div>
  );
}
