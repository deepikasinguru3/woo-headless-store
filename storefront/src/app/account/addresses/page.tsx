import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { getSession } from "@/lib/session";
import { getCustomer } from "@/lib/woo/rest-api";
import { AccountShell } from "@/components/AccountShell";
import { AddressFields } from "@/components/AddressFields";
import { AddressesForm } from "@/components/AuthForms";

export const metadata: Metadata = { title: "Addresses", robots: { index: false } };

export default function AddressesPage() {
  return (
    <Suspense fallback={<div className="h-64 animate-pulse rounded-lg bg-neutral-50" />}>
      <Content />
    </Suspense>
  );
}

async function Content() {
  const session = await getSession();
  if (!session) redirect("/account/login?next=/account/addresses");
  const customer = await getCustomer(session.customerId);

  return (
    <AccountShell name={session.name}>
      <h1 className="mb-6 text-2xl font-semibold">Addresses</h1>
      <AddressesForm>
        <section>
          <h2 className="mb-4 text-lg font-semibold">Billing address</h2>
          <AddressFields
            prefix="billing"
            defaults={{ ...customer.billing, email: customer.billing.email || customer.email }}
            withEmail
          />
        </section>
        <section>
          <h2 className="mb-4 text-lg font-semibold">Shipping address</h2>
          <AddressFields prefix="shipping" defaults={customer.shipping} />
        </section>
      </AddressesForm>
    </AccountShell>
  );
}
