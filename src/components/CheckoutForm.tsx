"use client";

import { useActionState, useState } from "react";
import { placeOrder } from "@/app/actions/checkout";
import type { ActionState } from "@/app/actions/cart";
import { AddressFields } from "./AddressFields";
import { FormMessage, SubmitButton, submitWithoutReset } from "./ui";
import type { Address, BillingAddress } from "@/lib/types";

export function CheckoutForm({
  billingDefaults,
  shippingDefaults,
  loggedIn,
  summary,
}: {
  billingDefaults: Partial<BillingAddress>;
  shippingDefaults: Partial<Address>;
  loggedIn: boolean;
  summary: React.ReactNode;
}) {
  const [state, action, pending] = useActionState<ActionState, FormData>(placeOrder, {});
  const [shipDifferent, setShipDifferent] = useState(false);

  return (
    <form onSubmit={submitWithoutReset(action)} className="grid gap-10 lg:grid-cols-[1fr_380px]">
      <div className="space-y-8">
        <section>
          <h2 className="mb-4 text-lg font-semibold">Billing details</h2>
          <AddressFields prefix="billing" defaults={billingDefaults} withEmail />
        </section>
        <section>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" name="ship_to_different" checked={shipDifferent} onChange={(e) => setShipDifferent(e.target.checked)} />
            Ship to a different address
          </label>
          {shipDifferent && (
            <div className="mt-4">
              <AddressFields prefix="shipping" defaults={shippingDefaults} />
            </div>
          )}
        </section>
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
        {summary}
        <div className="rounded-md bg-neutral-50 p-3 text-sm text-neutral-700">
          Payment: <strong>Cash on delivery</strong>
          <p className="mt-1 text-xs text-neutral-500">Online payment will be added in a later phase.</p>
        </div>
        <FormMessage state={state} />
        <SubmitButton className="btn w-full" pendingText="Placing order…" pending={pending}>
          Place order
        </SubmitButton>
      </aside>
    </form>
  );
}
