import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { getOrder } from "@/lib/woo/rest-api";
import { OrderDetails } from "@/components/OrderDetails";
import { isAwaitingOnlinePayment } from "@/lib/payments";

export const metadata: Metadata = { title: "Order received", robots: { index: false } };

export default function OrderReceivedPage(props: PageProps<"/order-received/[id]">) {
  return (
    <Suspense fallback={<div className="h-64 animate-pulse rounded-lg bg-neutral-50" />}>
      <Content params={props.params} searchParams={props.searchParams} />
    </Suspense>
  );
}

async function Content({ params, searchParams }: Pick<PageProps<"/order-received/[id]">, "params" | "searchParams">) {
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  const key = typeof sp.key === "string" ? sp.key : "";

  // The order key in the URL proves this visitor placed the order.
  const order = await getOrder(Number(id)).catch(() => null);
  if (!order || !key || order.order_key !== key) notFound();

  if (isAwaitingOnlinePayment(order)) {
    return (
      <div className="mx-auto max-w-2xl">
        <div className="mb-8 rounded-lg bg-amber-50 p-6">
          <h1 className="text-2xl font-semibold text-amber-900">Payment pending</h1>
          <p className="mt-2 text-sm text-amber-800">Order #{order.number} isn&apos;t paid yet. Complete the payment to confirm it.</p>
          <Link href={`/pay/${order.id}?key=${encodeURIComponent(key)}`} className="btn mt-4">
            Pay now
          </Link>
        </div>
        <OrderDetails order={order} />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-2xl">
      <div className="mb-8 rounded-lg bg-green-50 p-6">
        <h1 className="text-2xl font-semibold text-green-900">Thank you. Your order has been received.</h1>
        <p className="mt-2 text-sm text-green-800">
          Order #{order.number} · a confirmation email has been sent to {order.billing.email}.
        </p>
      </div>
      <OrderDetails order={order} />
      <Link href="/shop" className="btn mt-8">
        Continue shopping
      </Link>
    </div>
  );
}
