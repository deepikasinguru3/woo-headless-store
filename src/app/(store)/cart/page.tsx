import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { Suspense } from "react";
import { readCart } from "@/lib/data/cart";
import { removeCartItem, removeCoupon, updateCartItem } from "@/app/actions/cart";
import { CouponForm } from "@/components/CartParts";
import { CartTotals } from "@/components/CartTotals";
import { Placeholder } from "@/components/Placeholder";
import { SubmitButton } from "@/components/ui";
import { formatMoney } from "@/lib/format";

export const metadata: Metadata = { title: "Cart" };

export default function CartPage() {
  return (
    <div>
      <h1 className="mb-8 text-3xl font-semibold tracking-tight">Your cart</h1>
      <Suspense fallback={<div className="h-64 animate-pulse rounded-lg bg-neutral-50" />}>
        <Content />
      </Suspense>
    </div>
  );
}

async function Content() {
  const cart = await readCart();
  if (!cart.lines.length) {
    return (
      <div className="py-16 text-center">
        {cart.notices.map((n) => (
          <p key={n} className="mb-2 text-sm text-amber-700">
            {n}
          </p>
        ))}
        <p className="text-neutral-600">Your cart is empty.</p>
        <Link href="/shop" className="btn mt-6">
          Continue shopping
        </Link>
      </div>
    );
  }

  return (
    <div className="grid gap-10 lg:grid-cols-[1fr_360px]">
      <div>
        {(cart.notices.length > 0 || cart.couponError) && (
          <div className="mb-4 space-y-1 rounded-md bg-amber-50 p-3 text-sm text-amber-800">
            {[...cart.notices, cart.couponError].filter(Boolean).map((n) => (
              <p key={n}>{n}</p>
            ))}
          </div>
        )}
        <ul className="divide-y divide-neutral-200 border-y border-neutral-200">
          {cart.lines.map((line) => (
            <li key={line.key} className="flex gap-4 py-5">
              <Link href={`/product/${line.slug}`} className="relative h-24 w-24 shrink-0 overflow-hidden rounded-md bg-neutral-100">
                {line.image ? <Image src={line.image} alt="" fill sizes="96px" className="object-cover" /> : <Placeholder name={line.name} />}
              </Link>
              <div className="flex flex-1 flex-col">
                <div className="flex justify-between gap-4">
                  <div>
                    <Link href={`/product/${line.slug}`} className="font-medium hover:underline">
                      {line.name}
                    </Link>
                    {line.variantName && <p className="text-sm text-neutral-500">Option: {line.variantName}</p>}
                    <p className="text-sm text-neutral-500">{formatMoney(line.unitPrice)} each</p>
                  </div>
                  <p className="font-medium">{formatMoney(line.total)}</p>
                </div>
                <div className="mt-auto flex items-center gap-3 pt-3">
                  <form action={updateCartItem} className="flex items-center gap-2">
                    <input type="hidden" name="key" value={line.key} />
                    <label className="sr-only" htmlFor={`qty-${line.key}`}>
                      Quantity
                    </label>
                    <input
                      id={`qty-${line.key}`}
                      name="quantity"
                      type="number"
                      min={0}
                      max={line.maxQuantity}
                      defaultValue={line.quantity}
                      className="input w-20"
                    />
                    <SubmitButton className="btn-secondary" pendingText="…">
                      Update
                    </SubmitButton>
                  </form>
                  <form action={removeCartItem}>
                    <input type="hidden" name="key" value={line.key} />
                    <SubmitButton className="text-sm text-red-700 hover:underline" pendingText="Removing…">
                      Remove
                    </SubmitButton>
                  </form>
                </div>
              </div>
            </li>
          ))}
        </ul>
      </div>

      <aside className="h-fit space-y-6 rounded-lg border border-neutral-200 p-6">
        {cart.couponCode ? (
          <div className="flex items-center justify-between text-sm">
            <span className="rounded bg-green-50 px-2 py-0.5 font-mono text-green-800">{cart.couponCode}</span>
            <form action={removeCoupon}>
              <SubmitButton className="text-red-700 hover:underline" pendingText="…">
                Remove coupon
              </SubmitButton>
            </form>
          </div>
        ) : (
          <CouponForm />
        )}
        <CartTotals cart={cart} />
        <Link href="/checkout" className="btn w-full">
          Proceed to checkout
        </Link>
      </aside>
    </div>
  );
}
