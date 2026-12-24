import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { requireAdmin } from "@/lib/session";
import { getProductById, listCategories } from "@/lib/data/admin";
import { deleteProduct } from "../../actions";
import { ProductForm } from "../../forms";
import { AdminSkeleton, Notice, PageHeader, sp1 } from "../../ui";
import { SubmitButton } from "@/components/ui";

export const metadata = { title: "Edit product" };

export default function EditProductPage(props: PageProps<"/admin/products/[id]">) {
  return (
    <div>
      <Link href="/admin/products" className="text-sm text-brand hover:underline">
        ← Products
      </Link>
      <Suspense fallback={<AdminSkeleton />}>
        <Content params={props.params} searchParams={props.searchParams} />
      </Suspense>
    </div>
  );
}

async function Content({ params, searchParams }: Pick<PageProps<"/admin/products/[id]">, "params" | "searchParams">) {
  const { id } = await params;
  await requireAdmin(`/admin/products/${id}`);
  const [product, categories, sp] = await Promise.all([getProductById(Number(id)), listCategories(), searchParams]);
  if (!product) notFound();

  return (
    <>
      <PageHeader
        title={product.name}
        action={
          <div className="flex items-center gap-3">
            {product.status === "published" && (
              <Link href={`/product/${product.slug}`} target="_blank" className="btn-secondary">
                View in store ↗
              </Link>
            )}
            <form action={deleteProduct}>
              <input type="hidden" name="id" value={product.id} />
              <SubmitButton className="btn-secondary text-red-700" pendingText="Deleting…">
                Delete
              </SubmitButton>
            </form>
          </div>
        }
      />
      {sp1(sp.saved) && <Notice>Product saved. The store updates straight away.</Notice>}
      <ProductForm key={product.id + product.createdAt + (sp1(sp.saved) || "")} product={product} categories={categories} />
    </>
  );
}
