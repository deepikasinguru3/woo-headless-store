import Link from "next/link";
import { logout } from "@/app/actions/auth";

export function AccountShell({ name, children }: { name: string; children: React.ReactNode }) {
  return (
    <div className="grid gap-10 md:grid-cols-[200px_1fr]">
      <aside className="space-y-1 text-sm">
        <p className="mb-4 text-neutral-500">Hello, {name}</p>
        <Link href="/account" className="block rounded px-2 py-1.5 hover:bg-neutral-100">
          Orders
        </Link>
        <Link href="/account/addresses" className="block rounded px-2 py-1.5 hover:bg-neutral-100">
          Addresses
        </Link>
        <form action={logout}>
          <button type="submit" className="block w-full rounded px-2 py-1.5 text-left text-red-700 hover:bg-neutral-100">
            Log out
          </button>
        </form>
      </aside>
      <div>{children}</div>
    </div>
  );
}
