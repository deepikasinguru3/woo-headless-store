"use client";

import { useActionState } from "react";
import { applyCoupon, type ActionState } from "@/app/actions/cart";
import { FormMessage, SubmitButton, submitWithoutReset } from "./ui";

export function CouponForm() {
  const [state, action, pending] = useActionState<ActionState, FormData>(applyCoupon, {});
  return (
    <form onSubmit={submitWithoutReset(action)} className="space-y-2">
      <label htmlFor="coupon" className="label">
        Coupon code
      </label>
      <div className="flex gap-2">
        <input id="coupon" name="code" className="input uppercase" placeholder="Enter code" />
        <SubmitButton className="btn-secondary" pendingText="Applying…" pending={pending}>
          Apply
        </SubmitButton>
      </div>
      <FormMessage state={state} />
    </form>
  );
}
