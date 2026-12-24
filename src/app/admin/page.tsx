import Link from "next/link";
import { Suspense } from "react";
import { requireAdmin } from "@/lib/session";
import { dashboardStats } from "@/lib/data/admin";
import { getSettings } from "@/lib/data/catalog";
import { OrderStatus } from "@/components/OrderDetails";
import { formatDate, formatMoney } from "@/lib/format";
import { AdminSkeleton, Card, PageHeader, Table } from "./ui";

export default function DashboardPage() {
  return (
    <Suspense fallback={<AdminSkeleton />}>
      <Dashboard />
    </Suspense>
  );
}

async function Dashboard() {
  const session = await requireAdmin("/admin");
  const settings = await getSettings();
  const s = await dashboardStats(settings.lowStockThreshold);
  const tiles = [
    ["Revenue (30 days)", formatMoney(s.revenue30)],
    ["Orders (30 days)", String(s.orders30)],
    ["To process", String(s.processing)],
    ["Customers", String(s.customers)],
  ];

  return (
    <div>
      <PageHeader title={`Hello, ${session.name.split(" ")[0]}`} action={<Link href="/admin/products/new" className="btn">+ Add product</Link>} />
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {tiles.map(([label, value]) => (
          <Card key={label}>
            <p className="text-sm text-neutral-500">{label}</p>
            <p className="mt-1 text-2xl font-semibold">{value}</p>
          </Card>
        ))}
      </div>

      <div className="mt-8 grid gap-6 lg:grid-cols-[2fr_1fr]">
        <div>
          <div className="mb-3 flex items-baseline justify-between">
            <h2 className="font-semibold">Recent orders</h2>
            <Link href="/admin/orders" className="text-sm text-brand hover:underline">
              View all
            </Link>
          </div>
          {s.recent.length === 0 ? (
            <Card>
              <p className="text-sm text-neutral-500">No orders yet. They&apos;ll appear here as soon as customers check out.</p>
            </Card>
          ) : (
            <Table head={["Order", "Customer", "Date", "Status", "Total"]}>
              {s.recent.map((o) => (
                <tr key={o.id}>
                  <td className="px-4 py-2.5">
                    <Link href={`/admin/orders/${o.id}`} className="font-medium text-brand hover:underline">
                      #{o.id}
                    </Link>
                  </td>
                  <td className="px-4 py-2.5">{`${o.billing.first_name} ${o.billing.last_name}`}</td>
                  <td className="px-4 py-2.5">{formatDate(o.createdAt)}</td>
                  <td className="px-4 py-2.5">
                    <OrderStatus status={o.status} />
                  </td>
                  <td className="px-4 py-2.5">{formatMoney(o.total)}</td>
                </tr>
              ))}
            </Table>
          )}
        </div>
        <div>
          <h2 className="mb-3 font-semibold">Low stock</h2>
          <Card>
            {s.lowStock.length === 0 ? (
              <p className="text-sm text-neutral-500">Everything is well stocked.</p>
            ) : (
              <ul className="space-y-2 text-sm">
                {s.lowStock.map((p, i) => (
                  <li key={i} className="flex justify-between gap-2">
                    <Link href={`/admin/products/${p.id}`} className="hover:underline">
                      {p.name}
                      {p.variant && <span className="text-neutral-500"> ({p.variant})</span>}
                    </Link>
                    <span className={p.stock === 0 ? "font-medium text-red-700" : "text-amber-700"}>{p.stock === 0 ? "Out" : p.stock}</span>
                  </li>
                ))}
              </ul>
            )}
            <Link href="/admin/inventory" className="mt-4 block text-sm text-brand hover:underline">
              Manage inventory →
            </Link>
          </Card>
          <Card className="mt-4">
            <p className="text-sm text-neutral-500">All-time revenue</p>
            <p className="mt-1 text-xl font-semibold">{formatMoney(s.revenue)}</p>
            <p className="mt-2 text-xs text-neutral-500">
              {s.orders} orders · {s.products} products
            </p>
          </Card>
        </div>
      </div>
    </div>
  );
}
