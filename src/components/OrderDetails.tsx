import { formatDate, formatMoney, STATUS_LABELS } from "@/lib/format";
import type { Address, Order } from "@/lib/types";

export function OrderStatus({ status }: { status: string }) {
  const tone =
    status === "completed"
      ? "bg-green-100 text-green-800"
      : status === "cancelled" || status === "refunded"
        ? "bg-red-100 text-red-800"
        : status === "processing"
          ? "bg-blue-100 text-blue-800"
          : "bg-amber-100 text-amber-800";
  return <span className={`rounded px-2 py-0.5 text-xs font-medium ${tone}`}>{STATUS_LABELS[status] ?? status}</span>;
}

export function AddressBlock({ title, address }: { title: string; address: Partial<Address> & { email?: string } }) {
  if (!address?.address_1) return null;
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

export function OrderDetails({ order }: { order: Order }) {
  return (
    <div className="space-y-8">
      <dl className="grid grid-cols-2 gap-4 rounded-lg border border-neutral-200 p-4 text-sm sm:grid-cols-4">
        <div>
          <dt className="text-neutral-500">Order</dt>
          <dd className="font-medium">#{order.id}</dd>
        </div>
        <div>
          <dt className="text-neutral-500">Date</dt>
          <dd className="font-medium">{formatDate(order.createdAt)}</dd>
        </div>
        <div>
          <dt className="text-neutral-500">Status</dt>
          <dd>
            <OrderStatus status={order.status} />
          </dd>
        </div>
        <div>
          <dt className="text-neutral-500">Payment</dt>
          <dd className="font-medium">Cash on delivery</dd>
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
          {order.items.map((item, i) => (
            <tr key={i} className="border-b border-neutral-100">
              <td className="py-2">
                {item.name}
                {item.variantName && <span className="text-neutral-500"> ({item.variantName})</span>} × {item.quantity}
              </td>
              <td className="py-2 text-right">{formatMoney(item.total)}</td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr>
            <td className="pt-3">Subtotal</td>
            <td className="pt-3 text-right">{formatMoney(order.subtotal)}</td>
          </tr>
          {order.discount > 0 && (
            <tr>
              <td>Discount {order.couponCode && `(${order.couponCode})`}</td>
              <td className="text-right">−{formatMoney(order.discount)}</td>
            </tr>
          )}
          <tr>
            <td>Shipping</td>
            <td className="text-right">{order.shippingTotal === 0 ? "Free" : formatMoney(order.shippingTotal)}</td>
          </tr>
          <tr className="font-semibold">
            <td className="pt-2">Total</td>
            <td className="pt-2 text-right">{formatMoney(order.total)}</td>
          </tr>
        </tfoot>
      </table>

      {order.customerNote && (
        <div className="rounded-md bg-neutral-50 p-3 text-sm">
          <span className="font-medium">Note:</span> {order.customerNote}
        </div>
      )}

      <div className="grid gap-6 sm:grid-cols-2">
        <AddressBlock title="Billing address" address={order.billing} />
        <AddressBlock title="Shipping address" address={order.shipping} />
      </div>
    </div>
  );
}
