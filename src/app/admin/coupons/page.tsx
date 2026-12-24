import { Suspense } from "react";
import { requireAdmin } from "@/lib/session";
import { listCoupons } from "@/lib/data/admin";
import { deleteCoupon, toggleCoupon } from "../actions";
import { CouponCreateForm } from "../forms";
import { AdminSkeleton, Card, PageHeader, Table } from "../ui";
import { SubmitButton } from "@/components/ui";
import { formatDate, formatMoney } from "@/lib/format";

export const metadata = { title: "Coupons" };

export default function CouponsPage() {
  return (
    <div>
      <PageHeader title="Coupons" />
      <Suspense fallback={<AdminSkeleton />}>
        <Content />
      </Suspense>
    </div>
  );
}

async function Content() {
  await requireAdmin("/admin/coupons");
  const coupons = await listCoupons();
  return (
    <div className="space-y-6">
      <Card>
        <h2 className="mb-4 font-semibold">New coupon</h2>
        <CouponCreateForm />
      </Card>
      <Table head={["Code", "Discount", "Min. order", "Used", "Expires", "Status", ""]}>
        {coupons.map((c) => (
          <tr key={c.id}>
            <td className="px-4 py-2.5 font-mono font-medium">{c.code}</td>
            <td className="px-4 py-2.5">{c.type === "percent" ? `${c.amount}%` : formatMoney(c.amount)}</td>
            <td className="px-4 py-2.5">{c.minSubtotal ? formatMoney(c.minSubtotal) : "—"}</td>
            <td className="px-4 py-2.5">
              {c.usageCount}
              {c.maxUses ? ` / ${c.maxUses}` : ""}
            </td>
            <td className="px-4 py-2.5">{c.expiresAt ? formatDate(c.expiresAt) : "Never"}</td>
            <td className="px-4 py-2.5">
              <form action={toggleCoupon}>
                <input type="hidden" name="id" value={c.id} />
                <input type="hidden" name="active" value={String(!c.active)} />
                <SubmitButton className={`rounded px-2 py-0.5 text-xs ${c.active ? "bg-green-100 text-green-800" : "bg-neutral-200 text-neutral-700"}`} pendingText="…">
                  {c.active ? "Active" : "Disabled"}
                </SubmitButton>
              </form>
            </td>
            <td className="px-4 py-2.5 text-right">
              <form action={deleteCoupon}>
                <input type="hidden" name="id" value={c.id} />
                <SubmitButton className="text-sm text-red-700 hover:underline" pendingText="…">
                  Delete
                </SubmitButton>
              </form>
            </td>
          </tr>
        ))}
        {coupons.length === 0 && (
          <tr>
            <td colSpan={7} className="px-4 py-8 text-center text-neutral-500">
              No coupons yet.
            </td>
          </tr>
        )}
      </Table>
      <p className="text-xs text-neutral-500">Click a coupon&apos;s status to turn it on or off.</p>
    </div>
  );
}
