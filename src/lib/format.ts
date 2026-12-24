// Formatting helpers that work on both server and client.

const CURRENCY = process.env.NEXT_PUBLIC_CURRENCY || "INR";
const LOCALE = process.env.NEXT_PUBLIC_LOCALE || "en-IN";

const moneyFormat = new Intl.NumberFormat(LOCALE, { style: "currency", currency: CURRENCY });

/** 49900 (minor units) → "₹499.00" */
export function formatMoney(minor: number | null | undefined) {
  return moneyFormat.format((minor ?? 0) / 100);
}

/** "499" or "499.50" (what an admin types) → 49950 minor units. Returns null for empty/invalid. */
export function parseMoney(input: FormDataEntryValue | null): number | null {
  const s = String(input ?? "").trim().replace(/,/g, "");
  if (!s) return null;
  const n = Number(s);
  if (!Number.isFinite(n) || n < 0) return null;
  return Math.round(n * 100);
}

/** 49950 → "499.50" for pre-filling admin inputs. */
export function moneyInput(minor: number | null | undefined) {
  return minor == null ? "" : (minor / 100).toFixed(2);
}

export function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString(LOCALE, { year: "numeric", month: "short", day: "numeric" });
}

export function slugify(text: string) {
  return text
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}

export const STATUS_LABELS: Record<string, string> = {
  pending: "Pending payment",
  processing: "Processing",
  "on-hold": "On hold",
  completed: "Completed",
  cancelled: "Cancelled",
  refunded: "Refunded",
};
