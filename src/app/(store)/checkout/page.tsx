import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { readCart } from "@/lib/data/cart";
import { getUser } from "@/lib/data/users";
import { getSession } from "@/lib/session";
import { CheckoutForm } from "@/components/CheckoutForm";
import { CartTotals } from "@/components/CartTotals";
import { formatMoney } from "@/lib/format";

export const metadata: Metadata = { title: "Checkout" };

export default function CheckoutPage() {
  return (
    <div>
      <h1 className="mb-8 text-3xl font-semibold tracking-tight">Checkout</h1>
      <Suspense fallback={<div className="h-96 animate-pulse rounded-lg bg-neutral-50" />}>
        <Content />
      </Suspense>
    </div>
  );
}

async function Content() {
  const [cart, session] = await Promise.all([readCart(), getSession()]);
  if (!cart.lines.length) {
    return (
      <div className="py-16 text-center">
        <p className="text-neutral-600">Your cart is empty.</p>
        <Link href="/shop" className="btn mt-6">
          Continue shopping
        </Link>
      </div>
    );
  }
  const user = session ? await getUser(session.userId) : null;

  return (
    <>
      {!session && (
        <p className="mb-6 text-sm text-neutral-600">
          Have an account?{" "}
          <Link href="/account/login?next=/checkout" className="text-brand underline">
            Log in
          </Link>{" "}
          for faster checkout.
        </p>
      )}
      <CheckoutForm
        billingDefaults={{ ...user?.billing, email: user?.billing.email || user?.email || "" }}
        shippingDefaults={user?.shipping ?? {}}
        loggedIn={!!session}
        summary={
          <>
            <ul className="space-y-2 text-sm">
              {cart.lines.map((l) => (
                <li key={l.key} className="flex justify-between gap-3">
                  <span>
                    {l.name}
                    {l.variantName && ` (${l.variantName})`} × {l.quantity}
                  </span>
                  <span>{formatMoney(l.total)}</span>
                </li>
              ))}
            </ul>
            <CartTotals cart={cart} />
          </>
        }
      />
    </>
  );
}
