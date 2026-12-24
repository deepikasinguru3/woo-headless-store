import { decodeEntities, formatDate, formatRestPrice } from "@/lib/format";
import type { Address, RestOrder } from "@/lib/woo/types";

export const STATUS_LABELS: Record<string, string> = {
  pending: "Pending payment",
  processing: "Processing",
  "on-hold": "On hold",
  completed: "Completed",
  cancelled: "Cancelled",
  refunded: "Refunded",
  failed: "Failed",
};

export function OrderStatus({ status }: { status: string }) {
  const tone =
    status === "completed"
      ? "bg-green-100 text-green-800"
      : status === "cancelled" || status === "failed"
        ? "bg-red-100 text-red-800"
        : "bg-amber-100 text-amber-800";
  return <span className={`rounded px-2 py-0.5 text-xs font-medium ${tone}`}>{STATUS_LABELS[status] ?? status}</span>;
}

function AddressBlock({ title, address }: { title: string; address: Partial<Address> & { email?: string } }) {
  const lines = [
    `${address.first_name ?? ""} ${address.last_name ?? ""}`.trim(),
    address.company,
    address.address_1,
    address.address_2,
    [address.city, address.state, address.postcode].filter(Boolean).join(", "),
    address.country,
    address.phone,
    address.email,
  ].filter(Boolean);
  if (!address.address_1) return null;
  return (
    <div>
      <h3 className="mb-2 text-sm font-semibold">{title}</h3>
      <address className="text-sm not-italic leading-6 text-neutral-700">
        {lines.map((l, i) => (
          <div key={i}>{l}</div>
        ))}
      </address>
    </div>
  );
}

export function OrderDetails({ order }: { order: RestOrder }) {
  const money = (v: string) => formatRestPrice(v, order.currency_symbol);
  const subtotal = order.line_items.reduce((sum, i) => sum + Number(i.total), 0).toFixed(2);

  return (
    <div className="space-y-8">
      <dl className="grid grid-cols-2 gap-4 rounded-lg border border-neutral-200 p-4 text-sm sm:grid-cols-4">
        <div>
          <dt className="text-neutral-500">Order</dt>
          <dd className="font-medium">#{order.number}</dd>
        </div>
        <div>
          <dt className="text-neutral-500">Date</dt>
          <dd className="font-medium">{formatDate(order.date_created)}</dd>
        </div>
        <div>
          <dt className="text-neutral-500">Status</dt>
          <dd>
            <OrderStatus status={order.status} />
          </dd>
        </div>
        <div>
          <dt className="text-neutral-500">Payment</dt>
          <dd className="font-medium">{order.payment_method_title || "—"}</dd>
        </div>
      </dl>

      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-neutral-200 text-left text-neutral-500">
            <th className="py-2 font-normal">Product</th>
            <th className="py-2 text-right font-normal">Total</th>
          </tr>
        </thead>
        <tbody>
          {order.line_items.map((item) => (
            <tr key={item.id} className="border-b border-neutral-100">
              <td className="py-2">
                {decodeEntities(item.name)} × {item.quantity}
              </td>
              <td className="py-2 text-right">{money(item.total)}</td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr>
            <td className="pt-3">Subtotal</td>
            <td className="pt-3 text-right">{money(subtotal)}</td>
          </tr>
          {Number(order.discount_total) > 0 && (
            <tr>
              <td>Discount</td>
              <td className="text-right">−{money(order.discount_total)}</td>
            </tr>
          )}
          <tr>
            <td>Shipping</td>
            <td className="text-right">{money(order.shipping_total)}</td>
          </tr>
          {Number(order.total_tax) > 0 && (
            <tr>
              <td>Tax</td>
              <td className="text-right">{money(order.total_tax)}</td>
            </tr>
          )}
          <tr className="font-semibold">
            <td className="pt-2">Total</td>
            <td className="pt-2 text-right">{money(order.total)}</td>
          </tr>
        </tfoot>
      </table>

      <div className="grid gap-6 sm:grid-cols-2">
        <AddressBlock title="Billing address" address={order.billing} />
        <AddressBlock title="Shipping address" address={order.shipping} />
      </div>
    </div>
  );
}
