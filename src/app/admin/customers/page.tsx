import Link from "next/link";
import { Suspense } from "react";
import { requireAdmin } from "@/lib/session";
import { listCustomers } from "@/lib/data/admin";
import { formatDate, formatMoney } from "@/lib/format";
import { AdminSkeleton, PageHeader, Pager, sp1, Table } from "../ui";

export const metadata = { title: "Customers" };

export default function CustomersPage(props: PageProps<"/admin/customers">) {
  return (
    <div>
      <PageHeader title="Customers" />
      <Suspense fallback={<AdminSkeleton />}>
        <List searchParams={props.searchParams} />
      </Suspense>
    </div>
  );
}

async function List({ searchParams }: Pick<PageProps<"/admin/customers">, "searchParams">) {
  await requireAdmin("/admin/customers");
  const sp = await searchParams;
  const q = sp1(sp.q);
  const page = Number(sp1(sp.page)) || 1;
  const { items, total, totalPages } = await listCustomers({ search: q, page });
  return (
    <>
      <form className="mb-4 flex gap-2">
        <input name="q" defaultValue={q} placeholder="Search name or email" className="input max-w-xs" />
        <button className="btn-secondary">Search</button>
        <span className="ml-auto self-center text-sm text-neutral-500">{total} customers</span>
      </form>
      <Table head={["Name", "Email", "Joined", "Orders", "Total spent"]}>
        {items.map((c) => (
          <tr key={c.id} className="hover:bg-neutral-50">
            <td className="px-4 py-2.5">
              <Link href={`/admin/customers/${c.id}`} className="font-medium text-brand hover:underline">
                {`${c.firstName} ${c.lastName}`.trim() || "—"}
              </Link>
            </td>
            <td className="px-4 py-2.5">{c.email}</td>
            <td className="px-4 py-2.5">{formatDate(c.createdAt)}</td>
            <td className="px-4 py-2.5">{c.orderCount}</td>
            <td className="px-4 py-2.5">{formatMoney(c.totalSpent)}</td>
          </tr>
        ))}
        {items.length === 0 && (
          <tr>
            <td colSpan={5} className="px-4 py-10 text-center text-neutral-500">
              No customers yet. They appear here when someone creates an account.
            </td>
          </tr>
        )}
      </Table>
      <Pager page={page} totalPages={totalPages} href={(p) => `/admin/customers?${new URLSearchParams({ q, page: String(p) })}`} />
    </>
  );
}
