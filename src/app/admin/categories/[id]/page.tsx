import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { requireAdmin } from "@/lib/session";
import { listCategories } from "@/lib/data/admin";
import { deleteCategory } from "../../actions";
import { CategoryForm } from "../../forms";
import { AdminSkeleton, Card, PageHeader } from "../../ui";
import { SubmitButton } from "@/components/ui";

export const metadata = { title: "Edit category" };

export default function EditCategoryPage(props: PageProps<"/admin/categories/[id]">) {
  return (
    <div>
      <Link href="/admin/categories" className="text-sm text-brand hover:underline">
        ← Categories
      </Link>
      <Suspense fallback={<AdminSkeleton />}>
        <Content params={props.params} />
      </Suspense>
    </div>
  );
}

async function Content({ params }: Pick<PageProps<"/admin/categories/[id]">, "params">) {
  const { id } = await params;
  await requireAdmin(`/admin/categories/${id}`);
  const categories = await listCategories();
  const category = categories.find((c) => c.id === Number(id));
  if (!category) notFound();

  return (
    <>
      <PageHeader
        title={category.name}
        action={
          <form action={deleteCategory}>
            <input type="hidden" name="id" value={category.id} />
            <SubmitButton className="btn-secondary text-red-700" pendingText="Deleting…">
              Delete category
            </SubmitButton>
          </form>
        }
      />
      <Card className="max-w-lg">
        <CategoryForm category={category} categories={categories} />
        <p className="mt-4 text-xs text-neutral-500">Deleting a category keeps its products; they just become uncategorised.</p>
      </Card>
    </>
  );
}
