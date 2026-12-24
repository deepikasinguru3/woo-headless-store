import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { Suspense } from "react";
import { readCart } from "@/lib/cart-session";
import { removeCartItem, removeCoupon, updateCartItem } from "@/app/actions/cart";
import { CouponForm } from "@/components/CouponForm";
import { CartTotals } from "@/components/CartSummary";
import { SubmitButton } from "@/components/ui";
import { decodeEntities, formatPrice } from "@/lib/format";

export const metadata: Metadata = { title: "Cart" };

export default function CartPage() {
  return (
    <div>
      <h1 className="mb-8 text-3xl font-semibold tracking-tight">Your cart</h1>
      <Suspense fallback={<div className="h-64 animate-pulse rounded-lg bg-neutral-50" />}>
        <CartContent />
      </Suspense>
    </div>
  );
}

async function CartContent() {
  const cart = await readCart();

  if (!cart || cart.items.length === 0) {
    return (
      <div className="py-16 text-center">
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
        {cart.errors?.length > 0 && (
          <div className="mb-4 rounded-md bg-amber-50 p-3 text-sm text-amber-800">
            {cart.errors.map((e) => (
              <p key={e.code}>{e.message}</p>
            ))}
          </div>
        )}
        <ul className="divide-y divide-neutral-200 border-y border-neutral-200">
          {cart.items.map((item) => (
            <li key={item.key} className="flex gap-4 py-5">
              <div className="relative h-24 w-24 shrink-0 overflow-hidden rounded-md bg-neutral-100">
                {item.images[0] && (
                  <Image src={item.images[0].thumbnail || item.images[0].src} alt="" fill sizes="96px" className="object-cover" />
                )}
              </div>
              <div className="flex flex-1 flex-col">
                <div className="flex justify-between gap-4">
                  <div>
                    <p className="font-medium">{decodeEntities(item.name)}</p>
                    {item.variation.length > 0 && (
                      <p className="text-sm text-neutral-500">
                        {item.variation.map((v) => `${v.attribute}: ${v.value}`).join(", ")}
                      </p>
                    )}
                    <p className="text-sm text-neutral-500">{formatPrice(item.prices.price, item.prices)} each</p>
                  </div>
                  <p className="font-medium">{formatPrice(item.totals.line_subtotal, item.totals)}</p>
                </div>
                <div className="mt-auto flex items-center gap-3 pt-3">
                  <form action={updateCartItem} className="flex items-center gap-2">
                    <input type="hidden" name="key" value={item.key} />
                    <label className="sr-only" htmlFor={`qty-${item.key}`}>
                      Quantity
                    </label>
                    <input
                      id={`qty-${item.key}`}
                      name="quantity"
                      type="number"
                      min={0}
                      max={item.quantity_limits.maximum > 0 ? item.quantity_limits.maximum : undefined}
                      defaultValue={item.quantity}
                      className="input w-20"
                    />
                    <SubmitButton className="btn-secondary" pendingText="…">
                      Update
                    </SubmitButton>
                  </form>
                  <form action={removeCartItem}>
                    <input type="hidden" name="key" value={item.key} />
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
        <CouponForm />
        {cart.coupons.length > 0 && (
          <ul className="space-y-1 text-sm">
            {cart.coupons.map((c) => (
              <li key={c.code} className="flex items-center justify-between">
                <span className="rounded bg-green-50 px-2 py-0.5 font-mono text-green-800">{c.code}</span>
                <form action={removeCoupon}>
                  <input type="hidden" name="code" value={c.code} />
                  <SubmitButton className="text-red-700 hover:underline" pendingText="…">
                    Remove
                  </SubmitButton>
                </form>
              </li>
            ))}
          </ul>
        )}
        <CartTotals cart={cart} />
        <Link href="/checkout" className="btn w-full">
          Proceed to checkout
        </Link>
      </aside>
    </div>
  );
}
