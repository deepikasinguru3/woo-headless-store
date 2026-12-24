import "server-only";
import { getOrder, updateOrder } from "@/lib/woo/rest-api";
import type { RestOrder } from "@/lib/woo/types";
import {
  capturePayment,
  createRazorpayOrder,
  fetchPayment,
  PAYMENT_METHOD_ID,
  RazorpayError,
  razorpayKeyId,
  toMinorUnits,
} from "@/lib/razorpay";

/**
 * Glue between WooCommerce orders and Razorpay. The Razorpay order id is kept
 * on the WooCommerce order as the meta field "razorpay_order_id".
 */

const META_KEY = "razorpay_order_id";
const PAYABLE = ["pending", "failed"];

export function metaValue(order: RestOrder, key: string) {
  return order.meta_data?.find((m) => m.key === key)?.value as string | undefined;
}

export function isAwaitingOnlinePayment(order: RestOrder) {
  return order.payment_method === PAYMENT_METHOD_ID && PAYABLE.includes(order.status);
}

/** Loads an order and checks the secret order key from the customer's link. */
export async function getOrderForCustomer(orderId: number, key: string) {
  const order = await getOrder(orderId).catch(() => null);
  if (!order || !key || order.order_key !== key) throw new RazorpayError("Order not found.", 404);
  return order;
}

/** Creates (or reuses) the Razorpay order the customer pays against. */
export async function startPayment(orderId: number, key: string) {
  const order = await getOrderForCustomer(orderId, key);
  if (!isAwaitingOnlinePayment(order)) throw new RazorpayError("This order doesn't need payment.", 409);

  const amount = toMinorUnits(order.total);
  let razorpayOrderId = metaValue(order, META_KEY);
  if (!razorpayOrderId || metaValue(order, "razorpay_amount") !== String(amount)) {
    const rzp = await createRazorpayOrder(amount, order.currency, order.id);
    razorpayOrderId = rzp.id;
    await updateOrder(order.id, {
      meta_data: [
        { key: META_KEY, value: rzp.id },
        { key: "razorpay_amount", value: String(amount) },
      ],
    });
  }

  return {
    keyId: razorpayKeyId(),
    razorpayOrderId,
    amount,
    currency: order.currency,
    name: `${order.billing.first_name} ${order.billing.last_name}`.trim(),
    email: order.billing.email,
    contact: order.billing.phone,
  };
}

/**
 * Marks the WooCommerce order paid after checking the payment with Razorpay:
 * it must belong to this order's Razorpay order, be for the full amount and
 * currency, and be authorized/captured. Safe to call more than once (browser
 * callback and webhook can both arrive).
 */
export async function completePayment(orderId: number, razorpayOrderId: string, paymentId: string) {
  const order = await getOrder(orderId);
  if (order.payment_method !== PAYMENT_METHOD_ID) throw new RazorpayError("Wrong payment method for this order.");
  if (metaValue(order, META_KEY) !== razorpayOrderId) throw new RazorpayError("Payment does not belong to this order.");

  if (!PAYABLE.includes(order.status)) {
    // Already handled (e.g. the webhook got here first).
    if (order.transaction_id === paymentId) return order;
    throw new RazorpayError(`Order is already ${order.status}.`, 409);
  }

  const amount = toMinorUnits(order.total);
  let payment = await fetchPayment(paymentId);
  if (payment.order_id !== razorpayOrderId) throw new RazorpayError("Payment does not belong to this order.");
  if (payment.amount !== amount || payment.currency !== order.currency) {
    throw new RazorpayError("Paid amount doesn't match the order total.");
  }
  if (payment.status === "authorized") payment = await capturePayment(paymentId, amount, order.currency);
  if (payment.status !== "captured") throw new RazorpayError(`Payment is ${payment.status}, not completed.`);

  // set_paid moves the order to Processing, reduces stock and sends WooCommerce's emails.
  return updateOrder(order.id, { set_paid: true, transaction_id: paymentId });
}
