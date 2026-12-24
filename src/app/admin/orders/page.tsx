import Link from "next/link";
import { Suspense } from "react";
import { requireAdmin } from "@/lib/session";
import { listOrders } from "@/lib/data/admin";
import { OrderStatus } from "@/components/OrderDetails";
import { formatDate, formatMoney, STATUS_LABELS } from "@/lib/format";
import { AdminSkeleton, PageHeader, Pager, sp1, Table } from "../ui";

export const metadata = { title: "Orders" };

export default function OrdersPage(props: PageProps<"/admin/orders">) {
  return (
    <div>
      <PageHeader title="Orders" />
      <Suspense fallback={<AdminSkeleton />}>
        <List searchParams={props.searchParams} />
      </Suspense>
    </div>
  );
}

async function List({ searchParams }: Pick<PageProps<"/admin/orders">, "searchParams">) {
  await requireAdmin("/admin/orders");
  const sp = await searchParams;
  const status = sp1(sp.status);
  const q = sp1(sp.q);
  const page = Number(sp1(sp.page)) || 1;
  const { items, total, totalPages } = await listOrders({ status: status || undefined, search: q, page });

  return (
    <>
      <form className="mb-4 flex flex-wrap gap-2">
        <input name="q" defaultValue={q} placeholder="Order # or customer name/email" className="input max-w-xs" />
        <select name="status" defaultValue={status} className="input w-auto">
          <option value="">All statuses</option>
          {Object.entries(STATUS_LABELS).map(([v, l]) => (
            <option key={v} value={v}>
              {l}
            </option>
          ))}
        </select>
        <button className="btn-secondary">Filter</button>
        <span className="ml-auto self-center text-sm text-neutral-500">{total} orders</span>
      </form>
      <Table head={["Order", "Customer", "Date", "Items", "Status", "Total"]}>
        {items.map((o) => (
          <tr key={o.id} className="hover:bg-neutral-50">
            <td className="px-4 py-2.5">
              <Link href={`/admin/orders/${o.id}`} className="font-medium text-brand hover:underline">
                #{o.id}
              </Link>
            </td>
            <td className="px-4 py-2.5">
              {o.billing.first_name} {o.billing.last_name}
              <div className="text-xs text-neutral-500">{o.email}</div>
            </td>
            <td className="px-4 py-2.5">{formatDate(o.createdAt)}</td>
            <td className="px-4 py-2.5">{o.items.reduce((s, i) => s + i.quantity, 0)}</td>
            <td className="px-4 py-2.5">
              <OrderStatus status={o.status} />
            </td>
            <td className="px-4 py-2.5">{formatMoney(o.total)}</td>
          </tr>
        ))}
        {items.length === 0 && (
          <tr>
            <td colSpan={6} className="px-4 py-10 text-center text-neutral-500">
              No orders found.
            </td>
          </tr>
        )}
      </Table>
      <Pager page={page} totalPages={totalPages} href={(p) => `/admin/orders?${new URLSearchParams({ q, status, page: String(p) })}`} />
    </>
  );
}
