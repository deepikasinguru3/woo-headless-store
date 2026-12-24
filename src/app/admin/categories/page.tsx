import Link from "next/link";
import { Suspense } from "react";
import { requireAdmin } from "@/lib/session";
import { listCategories } from "@/lib/data/admin";
import { CategoryForm } from "../forms";
import { AdminSkeleton, Card, Notice, PageHeader, sp1, Table } from "../ui";

export const metadata = { title: "Categories" };

export default function CategoriesPage(props: PageProps<"/admin/categories">) {
  return (
    <div>
      <PageHeader title="Categories" />
      <Suspense fallback={<AdminSkeleton />}>
        <Content searchParams={props.searchParams} />
      </Suspense>
    </div>
  );
}

async function Content({ searchParams }: Pick<PageProps<"/admin/categories">, "searchParams">) {
  await requireAdmin("/admin/categories");
  const [categories, sp] = await Promise.all([listCategories(), searchParams]);
  const byParent = (parentId: number | null) => categories.filter((c) => c.parentId === parentId);

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
      <div>
        {sp1(sp.saved) && <Notice>Category saved.</Notice>}
        <Table head={["Name", "Slug", "Products", "Order"]}>
          {byParent(null).flatMap((c) => [c, ...byParent(c.id)]).map((c) => (
            <tr key={c.id}>
              <td className="px-4 py-2.5">
                <Link href={`/admin/categories/${c.id}`} className="font-medium text-brand hover:underline">
                  {c.parentId ? "— " : ""}
                  {c.name}
                </Link>
              </td>
              <td className="px-4 py-2.5 text-neutral-600">{c.slug}</td>
              <td className="px-4 py-2.5">{c.productCount}</td>
              <td className="px-4 py-2.5">{c.sort}</td>
            </tr>
          ))}
          {categories.length === 0 && (
            <tr>
              <td colSpan={4} className="px-4 py-10 text-center text-neutral-500">
                No categories yet. Add one on the right.
              </td>
            </tr>
          )}
        </Table>
      </div>
      <Card className="h-fit">
        <h2 className="mb-4 font-semibold">Add category</h2>
        <CategoryForm categories={categories} />
      </Card>
    </div>
  );
}
