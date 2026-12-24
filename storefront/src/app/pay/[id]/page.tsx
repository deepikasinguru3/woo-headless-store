import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { getOrder } from "@/lib/woo/rest-api";
import { isAwaitingOnlinePayment } from "@/lib/payments";
import { razorpayEnabled } from "@/lib/razorpay";
import { formatRestPrice, decodeEntities } from "@/lib/format";
import { PayButton } from "./PayButton";

export const metadata: Metadata = { title: "Complete payment", robots: { index: false } };

export default function PayPage(props: PageProps<"/pay/[id]">) {
  return (
    <Suspense fallback={<div className="h-64 animate-pulse rounded-lg bg-neutral-50" />}>
      <Content params={props.params} searchParams={props.searchParams} />
    </Suspense>
  );
}

async function Content({ params, searchParams }: Pick<PageProps<"/pay/[id]">, "params" | "searchParams">) {
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  const key = typeof sp.key === "string" ? sp.key : "";
  const order = await getOrder(Number(id)).catch(() => null);
  if (!order || !key || order.order_key !== key) notFound();
  if (!isAwaitingOnlinePayment(order)) redirect(`/order-received/${order.id}?key=${encodeURIComponent(key)}`);

  return (
    <div className="mx-auto max-w-lg">
      <h1 className="text-2xl font-semibold">Complete your payment</h1>
      <p className="mt-2 text-sm text-neutral-600">
        Order #{order.number} is reserved for you. Pay now to confirm it.
      </p>

      <div className="mt-6 rounded-lg border border-neutral-200 p-5">
        <ul className="space-y-1 text-sm">
          {order.line_items.map((item) => (
            <li key={item.id} className="flex justify-between gap-3">
              <span>
                {decodeEntities(item.name)} × {item.quantity}
              </span>
              <span>{formatRestPrice(item.total, order.currency_symbol)}</span>
            </li>
          ))}
        </ul>
        <div className="mt-3 flex justify-between border-t border-neutral-200 pt-3 font-semibold">
          <span>Total to pay</span>
          <span>{formatRestPrice(order.total, order.currency_symbol)}</span>
        </div>
      </div>

      <div className="mt-6">
        {razorpayEnabled() ? (
          <PayButton
            orderId={order.id}
            orderKey={key}
            label={`Pay ${formatRestPrice(order.total, order.currency_symbol)}`}
            storeName={process.env.NEXT_PUBLIC_STORE_NAME || "Store"}
            checkoutUrl={process.env.NEXT_PUBLIC_RAZORPAY_CHECKOUT_URL || "https://checkout.razorpay.com/v1/checkout.js"}
          />
        ) : (
          <p className="rounded-md bg-amber-50 p-3 text-sm text-amber-800">Online payment is temporarily unavailable. Please contact us.</p>
        )}
        <p className="mt-4 text-xs text-neutral-500">
          Payments are processed securely by Razorpay. If your payment fails you can try again from this page.
        </p>
      </div>
    </div>
  );
}
