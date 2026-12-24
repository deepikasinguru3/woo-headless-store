import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { requireCustomer } from "@/lib/session";
import { getOrder } from "@/lib/data/orders";
import { AccountShell } from "@/components/AccountShell";
import { OrderDetails } from "@/components/OrderDetails";

export const metadata: Metadata = { title: "Order details", robots: { index: false } };

export default function OrderPage(props: PageProps<"/account/orders/[id]">) {
  return (
    <Suspense fallback={<div className="h-64 animate-pulse rounded-lg bg-neutral-50" />}>
      <Content params={props.params} />
    </Suspense>
  );
}

async function Content({ params }: Pick<PageProps<"/account/orders/[id]">, "params">) {
  const { id } = await params;
  const session = await requireCustomer(`/account/orders/${id}`);
  const order = await getOrder(Number(id));
  if (!order || order.userId !== session.userId) notFound(); // customers only see their own orders

  return (
    <AccountShell name={session.name}>
      <Link href="/account" className="text-sm text-brand hover:underline">
        ← All orders
      </Link>
      <h1 className="mb-6 mt-2 text-2xl font-semibold">Order #{order.id}</h1>
      <OrderDetails order={order} />
    </AccountShell>
  );
}
