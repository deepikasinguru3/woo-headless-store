import Link from "next/link";
import { Suspense } from "react";
import { requireAdmin } from "@/lib/session";
import { listProducts } from "@/lib/data/admin";
import { formatMoney } from "@/lib/format";
import { Placeholder } from "@/components/Placeholder";
import { AdminSkeleton, Notice, PageHeader, Pager, sp1, Table } from "../ui";

export const metadata = { title: "Products" };

export default function ProductsPage(props: PageProps<"/admin/products">) {
  return (
    <div>
      <PageHeader title="Products" action={<Link href="/admin/products/new" className="btn">+ Add product</Link>} />
      <Suspense fallback={<AdminSkeleton />}>
        <List searchParams={props.searchParams} />
      </Suspense>
    </div>
  );
}

async function List({ searchParams }: Pick<PageProps<"/admin/products">, "searchParams">) {
  await requireAdmin("/admin/products");
  const sp = await searchParams;
  const q = sp1(sp.q);
  const status = sp1(sp.status);
  const page = Number(sp1(sp.page)) || 1;
  const { items, total, totalPages } = await listProducts({ search: q, status: status || undefined, page });

  return (
    <>
      {sp1(sp.deleted) && <Notice>Product deleted.</Notice>}
      <form className="mb-4 flex flex-wrap gap-2">
        <input name="q" defaultValue={q} placeholder="Search name or SKU" className="input max-w-xs" />
        <select name="status" defaultValue={status} className="input w-auto">
          <option value="">All statuses</option>
          <option value="published">Published</option>
          <option value="draft">Draft</option>
        </select>
        <button className="btn-secondary">Filter</button>
        <span className="ml-auto self-center text-sm text-neutral-500">{total} products</span>
      </form>
      <Table head={["", "Name", "SKU", "Stock", "Price", "Category", "Status"]}>
        {items.map((p) => {
          const stock = p.variants.length ? p.variants.reduce((s, v) => s + v.stock, 0) : p.stock;
          return (
            <tr key={p.id} className="hover:bg-neutral-50">
              <td className="w-14 px-4 py-2">
                <div className="relative h-10 w-10 overflow-hidden rounded bg-neutral-100">
                  {p.images[0] ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={p.images[0]} alt="" className="h-full w-full object-cover" />
                  ) : (
                    <Placeholder name={p.name} />
                  )}
                </div>
              </td>
              <td className="px-4 py-2">
                <Link href={`/admin/products/${p.id}`} className="font-medium text-brand hover:underline">
                  {p.name}
                </Link>
                {p.variants.length > 0 && <span className="ml-2 text-xs text-neutral-500">{p.variants.length} options</span>}
              </td>
              <td className="px-4 py-2 text-neutral-600">{p.sku || "—"}</td>
              <td className={`px-4 py-2 ${p.manageStock && stock === 0 ? "font-medium text-red-700" : ""}`}>
                {p.manageStock ? (stock === 0 ? "Out of stock" : stock) : "Not tracked"}
              </td>
              <td className="px-4 py-2">
                {p.salePrice != null ? (
                  <>
                    <del className="mr-1 text-neutral-400">{formatMoney(p.price)}</del>
                    {formatMoney(p.salePrice)}
                  </>
                ) : (
                  formatMoney(p.price)
                )}
              </td>
              <td className="px-4 py-2 text-neutral-600">{p.categoryName ?? "—"}</td>
              <td className="px-4 py-2">
                <span className={`rounded px-2 py-0.5 text-xs ${p.status === "published" ? "bg-green-100 text-green-800" : "bg-neutral-200 text-neutral-700"}`}>
                  {p.status === "published" ? "Published" : "Draft"}
                </span>
              </td>
            </tr>
          );
        })}
        {items.length === 0 && (
          <tr>
            <td colSpan={7} className="px-4 py-10 text-center text-neutral-500">
              No products found. <Link href="/admin/products/new" className="text-brand underline">Add your first product</Link>.
            </td>
          </tr>
        )}
      </Table>
      <Pager page={page} totalPages={totalPages} href={(p) => `/admin/products?${new URLSearchParams({ q, status, page: String(p) })}`} />
    </>
  );
}
