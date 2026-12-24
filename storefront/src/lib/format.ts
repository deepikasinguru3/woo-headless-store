import type { CurrencyInfo } from "@/lib/woo/types";

/** Format a Store API amount (minor units string, e.g. "1999") using the store's currency settings. */
export function formatPrice(amount: string | number | null | undefined, currency: CurrencyInfo): string {
  const minor = currency.currency_minor_unit ?? 2;
  const value = Number(amount ?? 0) / 10 ** minor;
  const [whole, fraction] = value.toFixed(minor).split(".");
  const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, currency.currency_thousand_separator || ",");
  const number = fraction ? `${grouped}${currency.currency_decimal_separator || "."}${fraction}` : grouped;
  return `${currency.currency_prefix ?? ""}${number}${currency.currency_suffix ?? ""}`;
}

/** Format a REST API v3 amount (decimal string, e.g. "19.99"). */
export function formatRestPrice(amount: string, symbol: string) {
  return `${decodeEntities(symbol)}${Number(amount).toFixed(2)}`;
}

/** Decode the HTML entities WooCommerce puts in names and currency symbols. */
export function decodeEntities(text: string): string {
  return text
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCharCode(parseInt(n, 16)))
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#039;|&apos;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&nbsp;/g, " ");
}

export function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString("en", { year: "numeric", month: "short", day: "numeric" });
}
