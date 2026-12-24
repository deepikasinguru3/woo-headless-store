import "server-only";
import crypto from "node:crypto";

/**
 * Minimal Razorpay client (Orders + Payments API) and signature checks.
 * Docs: https://razorpay.com/docs/payments/server-integration/
 *
 * Env: RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET (Dashboard → Account & Settings → API Keys),
 *      RAZORPAY_WEBHOOK_SECRET (Dashboard → Webhooks), optional.
 * Use rzp_test_… keys while testing; switch to rzp_live_… keys to take real money.
 */

export const PAYMENT_METHOD_ID = "headless_razorpay"; // gateway id registered by the WordPress mu-plugin

const apiBase = () => (process.env.RAZORPAY_API_BASE || "https://api.razorpay.com").replace(/\/+$/, "");

export function razorpayEnabled() {
  return Boolean(process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET);
}

export function razorpayKeyId() {
  return process.env.RAZORPAY_KEY_ID ?? "";
}

export class RazorpayError extends Error {
  constructor(message: string, public status = 400) {
    super(message);
  }
}

async function call<T>(method: "GET" | "POST", path: string, body?: unknown): Promise<T> {
  const auth = Buffer.from(`${process.env.RAZORPAY_KEY_ID}:${process.env.RAZORPAY_KEY_SECRET}`).toString("base64");
  const res = await fetch(`${apiBase()}/v1${path}`, {
    method,
    cache: "no-store",
    headers: { Authorization: `Basic ${auth}`, "Content-Type": "application/json" },
    body: body ? JSON.stringify(body) : undefined,
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new RazorpayError(json?.error?.description || `Razorpay request failed (${res.status})`, res.status);
  }
  return json as T;
}

export interface RazorpayOrder {
  id: string;
  amount: number;
  currency: string;
  receipt: string;
  status: string;
}

export interface RazorpayPayment {
  id: string;
  order_id: string;
  amount: number;
  currency: string;
  status: "created" | "authorized" | "captured" | "refunded" | "failed";
}

export function createRazorpayOrder(amount: number, currency: string, wooOrderId: number) {
  return call<RazorpayOrder>("POST", "/orders", {
    amount,
    currency,
    receipt: `woo_${wooOrderId}`,
    notes: { woo_order_id: String(wooOrderId) },
  });
}

export function fetchPayment(paymentId: string) {
  return call<RazorpayPayment>("GET", `/payments/${encodeURIComponent(paymentId)}`);
}

export function capturePayment(paymentId: string, amount: number, currency: string) {
  return call<RazorpayPayment>("POST", `/payments/${encodeURIComponent(paymentId)}/capture`, { amount, currency });
}

function safeEqual(a: string, b: string) {
  const ab = Buffer.from(a);
  const bb = Buffer.from(b);
  return ab.length === bb.length && crypto.timingSafeEqual(ab, bb);
}

/** Checks the signature Razorpay Checkout returns after a successful payment. */
export function verifyCheckoutSignature(razorpayOrderId: string, paymentId: string, signature: string) {
  const expected = crypto
    .createHmac("sha256", process.env.RAZORPAY_KEY_SECRET ?? "")
    .update(`${razorpayOrderId}|${paymentId}`)
    .digest("hex");
  return safeEqual(expected, signature);
}

/** Checks the X-Razorpay-Signature header on webhook calls. */
export function verifyWebhookSignature(rawBody: string, signature: string) {
  const secret = process.env.RAZORPAY_WEBHOOK_SECRET;
  if (!secret) return false;
  const expected = crypto.createHmac("sha256", secret).update(rawBody).digest("hex");
  return safeEqual(expected, signature);
}

/** "1234.50" (WooCommerce) → 123450 (paise) */
export function toMinorUnits(total: string) {
  return Math.round(Number(total) * 100);
}
