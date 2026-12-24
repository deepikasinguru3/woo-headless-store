import { formatPrice } from "@/lib/format";
import type { ProductPrices } from "@/lib/woo/types";

export function Price({ prices, className = "" }: { prices: ProductPrices; className?: string }) {
  if (prices.price_range) {
    const { min_amount, max_amount } = prices.price_range;
    return (
      <span className={className}>
        {min_amount === max_amount
          ? formatPrice(min_amount, prices)
          : `${formatPrice(min_amount, prices)} – ${formatPrice(max_amount, prices)}`}
      </span>
    );
  }
  const onSale = prices.sale_price && prices.sale_price !== prices.regular_price;
  return (
    <span className={className}>
      {onSale && (
        <del className="mr-2 text-neutral-400">{formatPrice(prices.regular_price, prices)}</del>
      )}
      <span className={onSale ? "text-accent" : ""}>{formatPrice(prices.price, prices)}</span>
    </span>
  );
}
