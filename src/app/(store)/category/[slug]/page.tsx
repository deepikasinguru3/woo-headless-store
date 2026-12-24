import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { getCategories, getCategoryBySlug } from "@/lib/data/catalog";
import { ProductListing } from "@/components/ProductListing";
import { ProductGridSkeleton } from "@/components/ProductCard";

export async function generateMetadata(props: PageProps<"/category/[slug]">): Promise<Metadata> {
  const { slug } = await props.params;
  const category = await getCategoryBySlug(slug);
  return category ? { title: category.name, description: category.description.slice(0, 160) } : { title: "Category not found" };
}

export default function CategoryPage(props: PageProps<"/category/[slug]">) {
  return (
    <Suspense fallback={<ProductGridSkeleton />}>
      <Content params={props.params} searchParams={props.searchParams} />
    </Suspense>
  );
}

async function Content({ params, searchParams }: Pick<PageProps<"/category/[slug]">, "params" | "searchParams">) {
  const { slug } = await params;
  const category = await getCategoryBySlug(slug);
  if (!category) notFound();
  const children = (await getCategories()).filter((c) => c.parentId === category.id);

  return (
    <div>
      <nav className="mb-2 text-sm text-neutral-500">
        <Link href="/shop" className="hover:underline">
          Shop
        </Link>{" "}
        / {category.name}
      </nav>
      <h1 className="text-3xl font-semibold tracking-tight">{category.name}</h1>
      {category.description && <p className="mt-2 max-w-2xl text-neutral-600">{category.description}</p>}
      {children.length > 0 && (
        <div className="mt-4 flex flex-wrap gap-2">
          {children.map((c) => (
            <Link key={c.id} href={`/category/${c.slug}`} className="btn-secondary">
              {c.name}
            </Link>
          ))}
        </div>
      )}
      <ProductListing searchParams={searchParams} basePath={`/category/${slug}`} categoryId={category.id} />
    </div>
  );
}
