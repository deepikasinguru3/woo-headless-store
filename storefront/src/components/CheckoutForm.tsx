"use client";

import { useActionState, useState } from "react";
import { placeOrder, updateCheckoutAddress } from "@/app/actions/checkout";
import type { ActionState } from "@/app/actions/cart";
import { AddressFields } from "./AddressFields";
import { FormMessage, SubmitButton, submitWithoutReset } from "./ui";
import { formatPrice } from "@/lib/format";
import type { Address, BillingAddress, Cart } from "@/lib/woo/types";

export function CheckoutForm({
  cart,
  billingDefaults,
  shippingDefaults,
  loggedIn,
  paymentLabel,
  totals,
}: {
  cart: Cart;
  billingDefaults: Partial<BillingAddress>;
  shippingDefaults: Partial<Address>;
  loggedIn: boolean;
  paymentLabel: string;
  totals: React.ReactNode;
}) {
  const [addressState, updateAddress, addressPending] = useActionState<ActionState, FormData>(updateCheckoutAddress, {});
  const [orderState, submitOrder, orderPending] = useActionState<ActionState, FormData>(placeOrder, {});
  const [shipDifferent, setShipDifferent] = useState(false);

  const packages = cart.shipping_rates ?? [];
  const hasRates = packages.some((p) => p.shipping_rates.length > 0);

  return (
    <form onSubmit={submitWithoutReset(submitOrder, { shipping: updateAddress })} className="grid gap-10 lg:grid-cols-[1fr_380px]">
      <div className="space-y-8">
        <section>
          <h2 className="mb-4 text-lg font-semibold">Billing details</h2>
          <AddressFields prefix="billing" defaults={billingDefaults} withEmail />
        </section>

        {cart.needs_shipping && (
          <section>
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                name="ship_to_different"
                checked={shipDifferent}
                onChange={(e) => setShipDifferent(e.target.checked)}
              />
              Ship to a different address
            </label>
            {shipDifferent && (
              <div className="mt-4">
                <AddressFields prefix="shipping" defaults={shippingDefaults} />
              </div>
            )}
          </section>
        )}

        <section>
          <label htmlFor="customer_note" className="label">
            Order notes (optional)
          </label>
          <textarea id="customer_note" name="customer_note" rows={3} className="input" />
        </section>

        {loggedIn && (
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" name="save_address" defaultChecked /> Save these addresses to my account
          </label>
        )}
      </div>

      <aside className="h-fit space-y-6 rounded-lg border border-neutral-200 p-6">
        <h2 className="text-lg font-semibold">Your order</h2>
        <ul className="space-y-2 text-sm">
          {cart.items.map((i) => (
            <li key={i.key} className="flex justify-between gap-3">
              <span>
                {i.name} × {i.quantity}
              </span>
              <span>{formatPrice(i.totals.line_subtotal, i.totals)}</span>
            </li>
          ))}
        </ul>

        {cart.needs_shipping && (
          <div className="space-y-2">
            <h3 className="text-sm font-medium">Shipping</h3>
            {hasRates ? (
              packages.map((pkg) =>
                pkg.shipping_rates.map((rate) => (
                  <label key={`${pkg.package_id}:${rate.rate_id}`} className="flex items-center justify-between gap-2 text-sm">
                    <span className="flex items-center gap-2">
                      <input
                        type="radio"
                        name="shipping_rate"
                        value={`${pkg.package_id}:${rate.rate_id}`}
                        defaultChecked={rate.selected}
                      />
                      {rate.name}
                    </span>
                    <span>{formatPrice(rate.price, cart.totals)}</span>
                  </label>
                )),
              )
            ) : (
              <p className="text-sm text-neutral-500">Enter your address to see shipping options.</p>
            )}
            <SubmitButton className="btn-secondary w-full" pendingText="Updating…" pending={addressPending} name="intent" value="shipping">
              Update shipping for this address
            </SubmitButton>
            <FormMessage state={addressState} />
          </div>
        )}

        {totals}

        <div className="rounded-md bg-neutral-50 p-3 text-sm text-neutral-700">
          Payment: <strong>{paymentLabel}</strong>
          <p className="mt-1 text-xs text-neutral-500">Online payment will be added in a later phase.</p>
        </div>

        <FormMessage state={orderState} />
        <SubmitButton className="btn w-full" pendingText="Placing order…" pending={orderPending || addressPending} name="intent" value="order">
          Place order
        </SubmitButton>
      </aside>
    </form>
  );
}
