import { formatMoney } from "@/lib/format";
import type { CartView } from "@/lib/data/cart";

export function CartTotals({ cart }: { cart: CartView }) {
  const row = (label: string, value: string, className = "") => (
    <div className={`flex justify-between py-1.5 ${className}`}>
      <dt>{label}</dt>
      <dd>{value}</dd>
    </div>
  );
  return (
    <dl className="text-sm">
      {row("Subtotal", formatMoney(cart.subtotal))}
      {cart.discount > 0 && row(`Discount (${cart.couponCode})`, `−${formatMoney(cart.discount)}`, "text-green-700")}
      {row("Shipping", cart.shipping === 0 ? "Free" : formatMoney(cart.shipping))}
      {row("Total", formatMoney(cart.total), "mt-2 border-t border-neutral-200 pt-3 text-base font-semibold")}
      {cart.freeShippingRemaining != null && cart.freeShippingRemaining > 0 && (
        <p className="mt-2 rounded bg-neutral-50 px-2 py-1.5 text-xs text-neutral-600">
          Add {formatMoney(cart.freeShippingRemaining)} more for free shipping.
        </p>
      )}
    </dl>
  );
}
