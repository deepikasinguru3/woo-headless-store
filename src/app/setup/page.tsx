import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { hasDatabase } from "@/lib/db";
import { adminExists } from "@/lib/data/users";
import { SetupForm } from "./SetupForm";

export const metadata: Metadata = { title: "Set up your store", robots: { index: false } };

export default function SetupPage() {
  return (
    <div className="mx-auto max-w-md px-4 py-16">
      <h1 className="text-2xl font-semibold">Set up your store</h1>
      <Suspense fallback={<p className="mt-6 text-neutral-500">Checking…</p>}>
        <Content />
      </Suspense>
    </div>
  );
}

async function Content() {
  await connection();
  if (!hasDatabase()) {
    return (
      <div className="mt-6 space-y-3 text-sm text-neutral-700">
        <p className="rounded-md bg-amber-50 p-3 text-amber-800">No database is connected yet.</p>
        <p>
          In Vercel, open your project → <strong>Storage</strong> → <strong>Create Database</strong> → <strong>Neon</strong>, connect it
          to this project, then <strong>redeploy</strong>. Locally, put <code>DATABASE_URL</code> in <code>.env.local</code>.
        </p>
      </div>
    );
  }
  let exists = false;
  try {
    exists = await adminExists();
  } catch (err) {
    return (
      <p className="mt-6 rounded-md bg-red-50 p-3 text-sm text-red-700">
        Can&apos;t reach the database: {(err as Error).message}
      </p>
    );
  }
  if (exists) {
    return (
      <div className="mt-6 space-y-4 text-sm">
        <p>This store is already set up.</p>
        <Link href="/account/login?next=/admin" className="btn">
          Log in to the admin portal
        </Link>
      </div>
    );
  }
  return (
    <>
      <p className="mt-2 text-sm text-neutral-600">Create the owner account for your admin portal. This page only works once.</p>
      <SetupForm />
    </>
  );
}
