import { revalidateTag } from "next/cache";
import { completePayment, getOrderForCustomer } from "@/lib/payments";
import { RazorpayError, verifyCheckoutSignature } from "@/lib/razorpay";

/**
 * Called by the browser after Razorpay Checkout succeeds. The signature proves
 * the result came from Razorpay; completePayment then re-checks the payment
 * with Razorpay's API before marking the WooCommerce order paid.
 */
export async function POST(request: Request) {
  const body = (await request.json().catch(() => ({}))) as {
    orderId?: number;
    key?: string;
    razorpay_order_id?: string;
    razorpay_payment_id?: string;
    razorpay_signature?: string;
  };
  const orderId = Number(body.orderId);
  const key = String(body.key ?? "");
  const rzpOrderId = String(body.razorpay_order_id ?? "");
  const paymentId = String(body.razorpay_payment_id ?? "");
  const signature = String(body.razorpay_signature ?? "");

  try {
    await getOrderForCustomer(orderId, key);
    if (!verifyCheckoutSignature(rzpOrderId, paymentId, signature)) {
      throw new RazorpayError("Payment verification failed.", 400);
    }
    await completePayment(orderId, rzpOrderId, paymentId);
    revalidateTag("products", "max"); // stock went down
    return Response.json({ ok: true, redirect: `/order-received/${orderId}?key=${encodeURIComponent(key)}` });
  } catch (err) {
    if (err instanceof RazorpayError) return Response.json({ error: err.message }, { status: err.status });
    console.error(err);
    return Response.json(
      { error: "We couldn't confirm your payment yet. If money was deducted, it will be confirmed automatically or refunded." },
      { status: 500 },
    );
  }
}
