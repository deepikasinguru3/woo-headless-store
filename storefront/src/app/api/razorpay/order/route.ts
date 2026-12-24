import { startPayment } from "@/lib/payments";
import { RazorpayError, razorpayEnabled } from "@/lib/razorpay";

/** Called by the Pay button: returns what Razorpay Checkout needs for this order. */
export async function POST(request: Request) {
  if (!razorpayEnabled()) return Response.json({ error: "Online payment is not configured." }, { status: 503 });
  const { orderId, key } = (await request.json().catch(() => ({}))) as { orderId?: number; key?: string };
  try {
    return Response.json(await startPayment(Number(orderId), String(key ?? "")));
  } catch (err) {
    if (err instanceof RazorpayError) return Response.json({ error: err.message }, { status: err.status });
    console.error(err);
    return Response.json({ error: "Couldn't start the payment. Please try again." }, { status: 500 });
  }
}
