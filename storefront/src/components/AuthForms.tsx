"use client";

import { useActionState } from "react";
import { login, register } from "@/app/actions/auth";
import { saveAddresses } from "@/app/actions/account";
import type { ActionState } from "@/app/actions/cart";
import { FormMessage, SubmitButton, submitWithoutReset } from "./ui";

export function LoginForm({ next }: { next?: string }) {
  const [state, action, pending] = useActionState<ActionState, FormData>(login, {});
  return (
    <form onSubmit={submitWithoutReset(action)} className="space-y-4">
      <input type="hidden" name="next" value={next ?? ""} />
      <div>
        <label htmlFor="email" className="label">
          Email or username
        </label>
        <input id="email" name="email" autoComplete="username" required className="input" />
      </div>
      <div>
        <label htmlFor="password" className="label">
          Password
        </label>
        <input id="password" name="password" type="password" autoComplete="current-password" required className="input" />
      </div>
      <FormMessage state={state} />
      <SubmitButton className="btn w-full" pendingText="Logging in…" pending={pending}>
        Log in
      </SubmitButton>
    </form>
  );
}

export function RegisterForm({ next }: { next?: string }) {
  const [state, action, pending] = useActionState<ActionState, FormData>(register, {});
  return (
    <form onSubmit={submitWithoutReset(action)} className="space-y-4">
      <input type="hidden" name="next" value={next ?? ""} />
      <div className="grid grid-cols-2 gap-4">
        <div>
          <label htmlFor="first_name" className="label">
            First name
          </label>
          <input id="first_name" name="first_name" autoComplete="given-name" required className="input" />
        </div>
        <div>
          <label htmlFor="last_name" className="label">
            Last name
          </label>
          <input id="last_name" name="last_name" autoComplete="family-name" className="input" />
        </div>
      </div>
      <div>
        <label htmlFor="email" className="label">
          Email
        </label>
        <input id="email" name="email" type="email" autoComplete="email" required className="input" />
      </div>
      <div>
        <label htmlFor="password" className="label">
          Password
        </label>
        <input
          id="password"
          name="password"
          type="password"
          minLength={8}
          autoComplete="new-password"
          required
          className="input"
        />
        <p className="mt-1 text-xs text-neutral-500">At least 8 characters.</p>
      </div>
      <FormMessage state={state} />
      <SubmitButton className="btn w-full" pendingText="Creating account…" pending={pending}>
        Create account
      </SubmitButton>
    </form>
  );
}

export function AddressesForm({ children }: { children: React.ReactNode }) {
  const [state, action, pending] = useActionState<ActionState, FormData>(saveAddresses, {});
  return (
    <form onSubmit={submitWithoutReset(action)} className="space-y-8">
      {children}
      <FormMessage state={state} />
      <SubmitButton pendingText="Saving…" pending={pending}>Save addresses</SubmitButton>
    </form>
  );
}
