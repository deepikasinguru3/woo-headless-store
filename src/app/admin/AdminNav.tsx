"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const LINKS = [
  ["/admin", "Dashboard"],
  ["/admin/orders", "Orders"],
  ["/admin/products", "Products"],
  ["/admin/categories", "Categories"],
  ["/admin/inventory", "Inventory"],
  ["/admin/customers", "Customers"],
  ["/admin/coupons", "Coupons"],
  ["/admin/settings", "Settings"],
] as const;

export function AdminNav({ horizontal = false }: { horizontal?: boolean }) {
  const path = usePathname();
  return (
    <nav className={horizontal ? "flex gap-3 overflow-x-auto text-sm" : "flex flex-col gap-0.5 px-3 text-sm"}>
      {LINKS.map(([href, label]) => {
        const active = href === "/admin" ? path === "/admin" : path.startsWith(href);
        return (
          <Link
            key={href}
            href={href}
            className={`whitespace-nowrap rounded px-3 py-2 ${active ? "bg-brand/10 font-medium text-brand" : "text-neutral-700 hover:bg-neutral-100"}`}
          >
            {label}
          </Link>
        );
      })}
    </nav>
  );
}
