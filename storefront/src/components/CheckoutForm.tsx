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
  onlinePayment,
  totals,
}: {
  cart: Cart;
  billingDefaults: Partial<BillingAddress>;
  shippingDefaults: Partial<Address>;
  loggedIn: boolean;
  paymentLabel: string;
  onlinePayment: boolean;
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

        <fieldset className="space-y-2">
          <legend className="mb-1 text-sm font-medium">Payment</legend>
          {onlinePayment && (
            <label className="flex cursor-pointer items-start gap-2 rounded-md border border-neutral-200 p-3 text-sm has-[:checked]:border-brand">
              <input type="radio" name="payment_method" value="razorpay" defaultChecked className="mt-0.5" />
              <span>
                <strong>Pay online</strong>
                <span className="block text-xs text-neutral-500">UPI, cards, netbanking and wallets, secured by Razorpay</span>
              </span>
            </label>
          )}
          <label className="flex cursor-pointer items-start gap-2 rounded-md border border-neutral-200 p-3 text-sm has-[:checked]:border-brand">
            <input type="radio" name="payment_method" value="cod" defaultChecked={!onlinePayment} className="mt-0.5" />
            <span>
              <strong>{paymentLabel}</strong>
              <span className="block text-xs text-neutral-500">Pay when your order arrives</span>
            </span>
          </label>
        </fieldset>

        <FormMessage state={orderState} />
        <SubmitButton className="btn w-full" pendingText="Placing order…" pending={orderPending || addressPending} name="intent" value="order">
          Place order
        </SubmitButton>
      </aside>
    </form>
  );
}
