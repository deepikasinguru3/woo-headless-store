import { revalidateTag } from "next/cache";
import { completePayment } from "@/lib/payments";
import { RazorpayError, verifyWebhookSignature } from "@/lib/razorpay";

/**
 * Razorpay webhook (Dashboard → Webhooks → https://YOUR-SITE/api/razorpay/webhook,
 * events: payment.captured, order.paid; secret = RAZORPAY_WEBHOOK_SECRET).
 * Confirms orders even if the customer closed the tab before returning.
 */
export async function POST(request: Request) {
  const raw = await request.text();
  const signature = request.headers.get("x-razorpay-signature") ?? "";
  if (!verifyWebhookSignature(raw, signature)) {
    return Response.json({ error: "Invalid signature" }, { status: 401 });
  }

  const event = JSON.parse(raw) as {
    event: string;
    payload?: {
      payment?: { entity?: { id: string; order_id: string; notes?: Record<string, string> } };
      order?: { entity?: { notes?: Record<string, string> } };
    };
  };
  if (event.event !== "payment.captured" && event.event !== "order.paid") {
    return Response.json({ ok: true, ignored: event.event });
  }

  const payment = event.payload?.payment?.entity;
  // Our Woo order id is in the Razorpay order's notes (and the payment's, set by the Pay button).
  const wooOrderId = Number(payment?.notes?.woo_order_id || event.payload?.order?.entity?.notes?.woo_order_id);
  if (!payment || !wooOrderId) {
    // Payments without our note (e.g. made outside the store) are not ours to handle.
    return Response.json({ ok: true, ignored: "no woo_order_id" });
  }

  try {
    await completePayment(wooOrderId, payment.order_id, payment.id);
    revalidateTag("products", "max");
    return Response.json({ ok: true });
  } catch (err) {
    if (err instanceof RazorpayError && err.status === 409) return Response.json({ ok: true, note: err.message });
    console.error("Razorpay webhook failed", err);
    // A 5xx makes Razorpay retry later.
    return Response.json({ error: "Could not process" }, { status: 500 });
  }
}
