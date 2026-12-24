import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { getSession } from "@/lib/session";
import { getCustomerOrders } from "@/lib/woo/rest-api";
import { AccountShell } from "@/components/AccountShell";
import { OrderStatus } from "@/components/OrderDetails";
import { formatDate, formatRestPrice } from "@/lib/format";

export const metadata: Metadata = { title: "My account", robots: { index: false } };

export default function AccountPage() {
  return (
    <Suspense fallback={<div className="h-64 animate-pulse rounded-lg bg-neutral-50" />}>
      <Orders />
    </Suspense>
  );
}

async function Orders() {
  const session = await getSession();
  if (!session) redirect("/account/login?next=/account");

  const orders = await getCustomerOrders(session.customerId);

  return (
    <AccountShell name={session.name}>
      <h1 className="mb-6 text-2xl font-semibold">Your orders</h1>
      {orders.length === 0 ? (
        <p className="text-neutral-600">
          No orders yet.{" "}
          <Link href="/shop" className="text-brand underline">
            Start shopping
          </Link>
        </p>
      ) : (
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-neutral-200 text-left text-neutral-500">
              <th className="py-2 font-normal">Order</th>
              <th className="py-2 font-normal">Date</th>
              <th className="py-2 font-normal">Status</th>
              <th className="py-2 text-right font-normal">Total</th>
            </tr>
          </thead>
          <tbody>
            {orders.map((o) => (
              <tr key={o.id} className="border-b border-neutral-100">
                <td className="py-3">
                  <Link href={`/account/orders/${o.id}`} className="text-brand underline">
                    #{o.number}
                  </Link>
                </td>
                <td className="py-3">{formatDate(o.date_created)}</td>
                <td className="py-3">
                  <OrderStatus status={o.status} />
                </td>
                <td className="py-3 text-right">{formatRestPrice(o.total, o.currency_symbol)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </AccountShell>
  );
}
