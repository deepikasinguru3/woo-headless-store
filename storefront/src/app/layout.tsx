import type { Metadata } from "next";
import { GeistSans } from "geist/font/sans";
import { GeistMono } from "geist/font/mono";
import Link from "next/link";
import { Suspense } from "react";
import { getCategories } from "@/lib/woo/store-api";
import { readCart } from "@/lib/cart-session";
import { getSession } from "@/lib/session";
import { decodeEntities } from "@/lib/format";
import "./globals.css";

const STORE_NAME = process.env.NEXT_PUBLIC_STORE_NAME || "Store";

export const metadata: Metadata = {
  title: { default: STORE_NAME, template: `%s | ${STORE_NAME}` },
  description: `Shop online at ${STORE_NAME}.`,
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body className={`${GeistSans.variable} ${GeistMono.variable} flex min-h-screen flex-col font-sans`}>
        <header className="border-b border-neutral-200">
          <div className="mx-auto flex max-w-7xl items-center gap-6 px-4 py-4">
            <Link href="/" className="text-xl font-semibold tracking-tight text-brand">
              {STORE_NAME}
            </Link>
            <form action="/shop" className="hidden flex-1 md:block">
              <input
                name="q"
                type="search"
                placeholder="Search products"
                aria-label="Search products"
                className="input max-w-sm"
              />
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
          © {STORE_NAME}
        </footer>
      </body>
    </html>
  );
}

async function CategoryNav() {
  const categories = (await getCategories()).filter((c) => c.parent === 0).slice(0, 8);
  if (!categories.length) return null;
  return (
    <div className="border-t border-neutral-100">
      <nav className="mx-auto flex max-w-7xl gap-5 overflow-x-auto px-4 py-2 text-sm text-neutral-600">
        {categories.map((c) => (
          <Link key={c.id} href={`/category/${c.slug}`} className="whitespace-nowrap hover:text-neutral-900">
            {decodeEntities(c.name)}
          </Link>
        ))}
      </nav>
    </div>
  );
}

async function AccountLink() {
  const session = await getSession();
  return (
    <Link href={session ? "/account" : "/account/login"} className="hover:underline">
      {session ? "My account" : "Log in"}
    </Link>
  );
}

async function CartCount() {
  const cart = await readCart();
  return <CartLink count={cart?.items_count ?? 0} />;
}

function CartLink({ count }: { count: number }) {
  return (
    <Link href="/cart" className="relative flex items-center gap-1 hover:underline">
      Cart
      <span className="min-w-5 rounded-full bg-brand px-1.5 text-center text-xs leading-5 text-white">{count}</span>
    </Link>
  );
}
