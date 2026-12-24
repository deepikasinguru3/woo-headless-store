import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { logout } from "@/app/actions/auth";
import { AdminNav } from "./AdminNav";

export const metadata: Metadata = { title: { default: "Admin", template: "%s · Admin" }, robots: { index: false } };

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen bg-neutral-50">
      <aside className="hidden w-56 shrink-0 border-r border-neutral-200 bg-white md:flex md:flex-col">
        <Link href="/admin" className="px-5 py-5 text-lg font-semibold text-brand">
          Store admin
        </Link>
        <Suspense>
          <AdminNav />
        </Suspense>
        <div className="mt-auto space-y-1 border-t border-neutral-200 p-3 text-sm">
          <Link href="/" className="block rounded px-3 py-2 text-neutral-600 hover:bg-neutral-100">
            View store ↗
          </Link>
          <form action={logout}>
            <button type="submit" className="w-full rounded px-3 py-2 text-left text-red-700 hover:bg-neutral-100">
              Log out
            </button>
          </form>
        </div>
      </aside>
      <div className="flex min-w-0 flex-1 flex-col">
        <div className="border-b border-neutral-200 bg-white px-4 py-3 md:hidden">
          <Suspense>
            <AdminNav horizontal />
          </Suspense>
        </div>
        <main className="mx-auto w-full max-w-6xl flex-1 p-6">{children}</main>
      </div>
    </div>
  );
}
