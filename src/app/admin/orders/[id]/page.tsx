import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { requireAdmin } from "@/lib/session";
import { getOrder } from "@/lib/data/orders";
import { OrderDetails } from "@/components/OrderDetails";
import { OrderStatusForm } from "../../forms";
import { AdminSkeleton, Card, PageHeader } from "../../ui";

export const metadata = { title: "Order" };

export default function OrderPage(props: PageProps<"/admin/orders/[id]">) {
  return (
    <div>
      <Link href="/admin/orders" className="text-sm text-brand hover:underline">
        ← Orders
      </Link>
      <Suspense fallback={<AdminSkeleton />}>
        <Content params={props.params} />
      </Suspense>
    </div>
  );
}

async function Content({ params }: Pick<PageProps<"/admin/orders/[id]">, "params">) {
  const { id } = await params;
  await requireAdmin(`/admin/orders/${id}`);
  const order = await getOrder(Number(id));
  if (!order) notFound();
  return (
    <>
      <PageHeader title={`Order #${order.id}`} />
      <div className="grid gap-6 lg:grid-cols-[1fr_300px]">
        <Card>
          <OrderDetails order={order} />
        </Card>
        <div className="space-y-4">
          <Card>
            <h2 className="mb-4 font-semibold">Manage order</h2>
            <OrderStatusForm id={order.id} status={order.status} adminNote={order.adminNote} />
          </Card>
          <Card>
            <h2 className="mb-2 font-semibold">Customer</h2>
            <p className="text-sm">
              {order.billing.first_name} {order.billing.last_name}
            </p>
            <p className="text-sm text-neutral-600">{order.email}</p>
            <p className="text-sm text-neutral-600">{order.billing.phone}</p>
            {order.userId ? (
              <Link href={`/admin/customers/${order.userId}`} className="mt-2 block text-sm text-brand hover:underline">
                View customer →
              </Link>
            ) : (
              <p className="mt-2 text-xs text-neutral-500">Guest checkout</p>
            )}
          </Card>
        </div>
      </div>
    </>
  );
}
