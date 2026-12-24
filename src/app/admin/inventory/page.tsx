import Link from "next/link";
import { Suspense } from "react";
import { requireAdmin } from "@/lib/session";
import { inventory } from "@/lib/data/admin";
import { updateStock } from "../actions";
import { AdminSkeleton, PageHeader, Table } from "../ui";
import { SubmitButton } from "@/components/ui";

export const metadata = { title: "Inventory" };

export default function InventoryPage() {
  return (
    <div>
      <PageHeader title="Inventory" />
      <p className="-mt-4 mb-6 text-sm text-neutral-500">Update stock levels quickly. Changes show in the store immediately.</p>
      <Suspense fallback={<AdminSkeleton />}>
        <Content />
      </Suspense>
    </div>
  );
}

function StockForm({ kind, id, stock }: { kind: "product" | "variant"; id: number; stock: number }) {
  return (
    <form action={updateStock} className="flex items-center gap-2">
      <input type="hidden" name="kind" value={kind} />
      <input type="hidden" name="id" value={id} />
      <input name="stock" type="number" min={0} defaultValue={stock} aria-label="Stock" className="input w-24" key={stock} />
      <SubmitButton className="btn-secondary" pendingText="…">
        Save
      </SubmitButton>
    </form>
  );
}

async function Content() {
  await requireAdmin("/admin/inventory");
  const rows = await inventory();
  return (
    <Table head={["Product", "Option", "SKU", "Stock"]}>
      {rows.flatMap((p) =>
        p.variants.length
          ? p.variants.map((v, i) => (
              <tr key={`v${v.id}`}>
                <td className="px-4 py-2">
                  {i === 0 && (
                    <Link href={`/admin/products/${p.id}`} className="font-medium text-brand hover:underline">
                      {p.name}
                    </Link>
                  )}
                </td>
                <td className="px-4 py-2">{v.name}</td>
                <td className="px-4 py-2 text-neutral-600">{v.sku || "—"}</td>
                <td className={`px-4 py-2 ${v.stock === 0 ? "text-red-700" : ""}`}>
                  {p.manageStock ? <StockForm kind="variant" id={v.id} stock={v.stock} /> : "Not tracked"}
                </td>
              </tr>
            ))
          : [
              <tr key={`p${p.id}`}>
                <td className="px-4 py-2">
                  <Link href={`/admin/products/${p.id}`} className="font-medium text-brand hover:underline">
                    {p.name}
                  </Link>
                  {p.status === "draft" && <span className="ml-2 text-xs text-neutral-500">(draft)</span>}
                </td>
                <td className="px-4 py-2 text-neutral-400">—</td>
                <td className="px-4 py-2 text-neutral-600">{p.sku || "—"}</td>
                <td className="px-4 py-2">{p.manageStock ? <StockForm kind="product" id={p.id} stock={p.stock} /> : "Not tracked"}</td>
              </tr>,
            ],
      )}
      {rows.length === 0 && (
        <tr>
          <td colSpan={4} className="px-4 py-10 text-center text-neutral-500">
            No products yet.
          </td>
        </tr>
      )}
    </Table>
  );
}
