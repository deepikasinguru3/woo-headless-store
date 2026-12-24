"use client";

import { useActionState } from "react";
import { setupStore } from "@/app/actions/auth";
import type { ActionState } from "@/app/actions/cart";
import { FormMessage, SubmitButton, submitWithoutReset } from "@/components/ui";

export function SetupForm() {
  const [state, action, pending] = useActionState<ActionState, FormData>(setupStore, {});
  return (
    <form onSubmit={submitWithoutReset(action)} className="mt-6 space-y-4">
      <div>
        <label htmlFor="store_name" className="label">
          Store name
        </label>
        <input id="store_name" name="store_name" required className="input" placeholder="My Store" />
      </div>
      <div className="grid grid-cols-2 gap-4">
        <div>
          <label htmlFor="first_name" className="label">
            Your first name
          </label>
          <input id="first_name" name="first_name" required className="input" />
        </div>
        <div>
          <label htmlFor="last_name" className="label">
            Last name
          </label>
          <input id="last_name" name="last_name" className="input" />
        </div>
      </div>
      <div>
        <label htmlFor="email" className="label">
          Admin email
        </label>
        <input id="email" name="email" type="email" autoComplete="username" required className="input" />
      </div>
      <div>
        <label htmlFor="password" className="label">
          Admin password
        </label>
        <input id="password" name="password" type="password" minLength={8} autoComplete="new-password" required className="input" />
        <p className="mt-1 text-xs text-neutral-500">At least 8 characters. You&apos;ll use this to log into /admin.</p>
      </div>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" name="sample" defaultChecked /> Add sample products (you can delete them later)
      </label>
      <FormMessage state={state} />
      <SubmitButton className="btn w-full" pendingText="Setting up…" pending={pending}>
        Create admin account
      </SubmitButton>
    </form>
  );
}
