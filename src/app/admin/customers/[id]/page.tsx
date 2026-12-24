import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { requireAdmin } from "@/lib/session";
import { getCustomer } from "@/lib/data/admin";
import { AddressBlock, OrderStatus } from "@/components/OrderDetails";
import { formatDate, formatMoney } from "@/lib/format";
import { AdminSkeleton, Card, PageHeader, Table } from "../../ui";

export const metadata = { title: "Customer" };

export default function CustomerPage(props: PageProps<"/admin/customers/[id]">) {
  return (
    <div>
      <Link href="/admin/customers" className="text-sm text-brand hover:underline">
        ← Customers
      </Link>
      <Suspense fallback={<AdminSkeleton />}>
        <Content params={props.params} />
      </Suspense>
    </div>
  );
}

async function Content({ params }: Pick<PageProps<"/admin/customers/[id]">, "params">) {
  const { id } = await params;
  await requireAdmin(`/admin/customers/${id}`);
  const c = await getCustomer(Number(id));
  if (!c) notFound();
  const spent = c.orders.filter((o) => !["cancelled", "refunded"].includes(o.status)).reduce((s, o) => s + o.total, 0);

  return (
    <>
      <PageHeader title={`${c.firstName} ${c.lastName}`.trim() || c.email} />
      <div className="grid gap-6 lg:grid-cols-[1fr_300px]">
        <div>
          <h2 className="mb-3 font-semibold">Orders</h2>
          <Table head={["Order", "Date", "Status", "Total"]}>
            {c.orders.map((o) => (
              <tr key={o.id}>
                <td className="px-4 py-2.5">
                  <Link href={`/admin/orders/${o.id}`} className="font-medium text-brand hover:underline">
                    #{o.id}
                  </Link>
                </td>
                <td className="px-4 py-2.5">{formatDate(o.createdAt)}</td>
                <td className="px-4 py-2.5">
                  <OrderStatus status={o.status} />
                </td>
                <td className="px-4 py-2.5">{formatMoney(o.total)}</td>
              </tr>
            ))}
            {c.orders.length === 0 && (
              <tr>
                <td colSpan={4} className="px-4 py-8 text-center text-neutral-500">
                  No orders yet.
                </td>
              </tr>
            )}
          </Table>
        </div>
        <div className="space-y-4">
          <Card>
            <p className="text-sm text-neutral-600">{c.email}</p>
            <p className="mt-1 text-sm text-neutral-600">Customer since {formatDate(c.createdAt)}</p>
            <p className="mt-3 text-sm">
              {c.orders.length} orders · {formatMoney(spent)} spent
            </p>
          </Card>
          <Card className="space-y-4">
            <AddressBlock title="Billing address" address={c.billing} />
            <AddressBlock title="Shipping address" address={c.shipping} />
            {!c.billing.address_1 && !c.shipping.address_1 && <p className="text-sm text-neutral-500">No saved addresses.</p>}
          </Card>
        </div>
      </div>
    </>
  );
}
