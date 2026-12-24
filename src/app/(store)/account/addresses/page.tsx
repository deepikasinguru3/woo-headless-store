import type { Metadata } from "next";
import { Suspense } from "react";
import { requireCustomer } from "@/lib/session";
import { getUser } from "@/lib/data/users";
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
  const session = await requireCustomer("/account/addresses");
  const user = await getUser(session.userId);
  return (
    <AccountShell name={session.name}>
      <h1 className="mb-6 text-2xl font-semibold">Addresses</h1>
      <AddressesForm>
        <section>
          <h2 className="mb-4 text-lg font-semibold">Billing address</h2>
          <AddressFields prefix="billing" defaults={{ ...user?.billing, email: user?.billing.email || user?.email }} withEmail />
        </section>
        <section>
          <h2 className="mb-4 text-lg font-semibold">Shipping address</h2>
          <AddressFields prefix="shipping" defaults={user?.shipping} />
        </section>
      </AddressesForm>
    </AccountShell>
  );
}
