import { formatPrice } from "@/lib/format";
import type { Cart } from "@/lib/woo/types";

export function CartTotals({ cart }: { cart: Cart }) {
  const t = cart.totals;
  const row = (label: string, value: string, className = "") => (
    <div className={`flex justify-between py-1.5 ${className}`}>
      <dt>{label}</dt>
      <dd>{value}</dd>
    </div>
  );
  return (
    <dl className="text-sm">
      {row("Subtotal", formatPrice(t.total_items, t))}
      {Number(t.total_discount) > 0 && row("Discount", `−${formatPrice(t.total_discount, t)}`, "text-green-700")}
      {cart.needs_shipping &&
        row("Shipping", t.total_shipping == null ? "Calculated at checkout" : formatPrice(t.total_shipping, t))}
      {Number(t.total_tax) > 0 && row("Tax", formatPrice(t.total_tax, t))}
      {row("Total", formatPrice(t.total_price, t), "mt-2 border-t border-neutral-200 pt-3 text-base font-semibold")}
    </dl>
  );
}
