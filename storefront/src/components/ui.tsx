"use client";

import { startTransition } from "react";
import { useFormStatus } from "react-dom";
import type { ActionState } from "@/app/actions/cart";

/**
 * React 19 resets a <form action={…}> after the action runs, which would wipe
 * what the shopper typed when the server returns a validation error. Forms
 * that show errors submit through this handler instead, which keeps the input.
 * Pass several dispatchers to pick one by the clicked button's name="intent".
 */
export function submitWithoutReset(
  dispatch: (fd: FormData) => void,
  byIntent: Record<string, (fd: FormData) => void> = {},
) {
  return (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const submitter = (e.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null;
    const formData = new FormData(e.currentTarget, submitter);
    const intent = String(formData.get("intent") ?? "");
    startTransition(() => (byIntent[intent] ?? dispatch)(formData));
  };
}

export function SubmitButton({
  children,
  pendingText,
  className = "btn",
  pending,
  name,
  value,
}: {
  children: React.ReactNode;
  pendingText?: string;
  className?: string;
  /** Pass when the form uses submitWithoutReset (useFormStatus only sees form actions). */
  pending?: boolean;
  name?: string;
  value?: string;
}) {
  const status = useFormStatus();
  const busy = pending ?? status.pending;
  return (
    <button type="submit" className={className} disabled={busy} name={name} value={value}>
      {busy ? (pendingText ?? "Please wait…") : children}
    </button>
  );
}

export function FormMessage({ state }: { state: ActionState }) {
  if (state.error) {
    return (
      <p role="alert" className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">
        {state.error}
      </p>
    );
  }
  if (state.message) {
    return (
      <p role="status" className="rounded-md bg-green-50 px-3 py-2 text-sm text-green-800">
        {state.message}
      </p>
    );
  }
  return null;
}
