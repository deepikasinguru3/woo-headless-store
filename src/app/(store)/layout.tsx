import Link from "next/link";
import { Suspense } from "react";
import { getCategories, getSettings } from "@/lib/data/catalog";
import { readCart } from "@/lib/data/cart";
import { getSession } from "@/lib/session";

export default async function StoreLayout({ children }: { children: React.ReactNode }) {
  const { storeName } = await getSettings();
  return (
    <div className="flex min-h-screen flex-col">
      <header className="border-b border-neutral-200">
        <div className="mx-auto flex max-w-7xl items-center gap-6 px-4 py-4">
          <Link href="/" className="text-xl font-semibold tracking-tight text-brand">
            {storeName}
          </Link>
          <form action="/shop" className="hidden flex-1 md:block">
            <input name="q" type="search" placeholder="Search products" aria-label="Search products" className="input max-w-sm" />
          </form>
          <nav className="ml-auto flex items-center gap-5 text-sm">
            <Link href="/shop" className="hover:underline">
              Shop
            </Link>
            <Suspense fallback={<span className="text-neutral-400">Account</span>}>
              <AccountLink />
            </Suspense>
            <Suspense fallback={<CartLink count={0} />}>
              <CartCount />
            </Suspense>
          </nav>
        </div>
        <CategoryNav />
      </header>
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-8">{children}</main>
      <footer className="border-t border-neutral-200 py-8 text-center text-sm text-neutral-500">
        © {storeName}
      </footer>
    </div>
  );
}

async function CategoryNav() {
  const categories = (await getCategories()).filter((c) => c.parentId === null).slice(0, 8);
  if (!categories.length) return null;
  return (
    <div className="border-t border-neutral-100">
      <nav className="mx-auto flex max-w-7xl gap-5 overflow-x-auto px-4 py-2 text-sm text-neutral-600">
        {categories.map((c) => (
          <Link key={c.id} href={`/category/${c.slug}`} className="whitespace-nowrap hover:text-neutral-900">
            {c.name}
          </Link>
        ))}
      </nav>
    </div>
  );
}

async function AccountLink() {
  const session = await getSession();
  if (session?.role === "admin") {
    return (
      <Link href="/admin" className="hover:underline">
        Admin
      </Link>
    );
  }
  return (
    <Link href={session ? "/account" : "/account/login"} className="hover:underline">
      {session ? "My account" : "Log in"}
    </Link>
  );
}

async function CartCount() {
  const cart = await readCart();
  return <CartLink count={cart.itemCount} />;
}

function CartLink({ count }: { count: number }) {
  return (
    <Link href="/cart" className="relative flex items-center gap-1 hover:underline">
      Cart
      <span className="min-w-5 rounded-full bg-brand px-1.5 text-center text-xs leading-5 text-white">{count}</span>
    </Link>
  );
}
