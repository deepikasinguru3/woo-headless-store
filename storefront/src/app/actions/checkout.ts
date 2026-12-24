"use server";

import { redirect } from "next/navigation";
import { refresh } from "next/cache";
import { cartApi, checkout, WooError } from "@/lib/woo/store-api";
import { assignOrderToCustomer, updateCustomer } from "@/lib/woo/rest-api";
import { clearCartToken, getCartToken, persist } from "@/lib/cart-session";
import { getSession } from "@/lib/session";
import type { Address, BillingAddress } from "@/lib/woo/types";
import type { ActionState } from "./cart";
import { PAYMENT_METHOD_ID, razorpayEnabled } from "@/lib/razorpay";

const FIELDS = ["first_name", "last_name", "company", "address_1", "address_2", "city", "state", "postcode", "country", "phone"] as const;

function readAddresses(formData: FormData) {
  const billing = Object.fromEntries(FIELDS.map((f) => [f, String(formData.get(`billing_${f}`) ?? "").trim()])) as unknown as BillingAddress;
  billing.email = String(formData.get("billing_email") ?? "").trim();

  const shipToDifferent = formData.get("ship_to_different") === "on";
  const shipping: Address = shipToDifferent
    ? (Object.fromEntries(FIELDS.map((f) => [f, String(formData.get(`shipping_${f}`) ?? "").trim()])) as unknown as Address)
    : (Object.fromEntries(FIELDS.map((f) => [f, billing[f]])) as unknown as Address);
  return { billing, shipping };
}

function validate(billing: BillingAddress): string | null {
  const missing = (["first_name", "last_name", "address_1", "city", "postcode", "country", "email"] as const).filter(
    (f) => !billing[f],
  );
  if (missing.length) return `Please fill in: ${missing.map((f) => f.replace("_", " ")).join(", ")}.`;
  if (!/^\S+@\S+\.\S+$/.test(billing.email)) return "Enter a valid email address.";
  return null;
}

/** Saves the addresses to the cart so WooCommerce can calculate shipping and tax. */
export async function updateCheckoutAddress(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const { billing, shipping } = readAddresses(formData);
  try {
    await persist(await cartApi.updateCustomer(await getCartToken(), billing, shipping));
    refresh();
    return { ok: true, message: "Shipping options updated" };
  } catch (err) {
    return { error: err instanceof WooError ? err.message : "Could not update your address." };
  }
}

export async function placeOrder(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const token = await getCartToken();
  if (!token) return { error: "Your cart is empty." };

  const { billing, shipping } = readAddresses(formData);
  const invalid = validate(billing);
  if (invalid) return { error: invalid };

  const online = formData.get("payment_method") === "razorpay";
  if (online && !razorpayEnabled()) return { error: "Online payment isn't available right now. Choose Cash on delivery." };

  const rate = String(formData.get("shipping_rate") ?? "");
  const session = await getSession();
  let result;

  try {
    await persist(await cartApi.updateCustomer(token, billing, shipping));
    if (rate) {
      const [packageId, rateId] = [rate.slice(0, rate.indexOf(":")), rate.slice(rate.indexOf(":") + 1)];
      await persist(await cartApi.selectShippingRate(token, Number(packageId), rateId));
    }
    result = await checkout(token, {
      billing_address: billing,
      shipping_address: shipping,
      customer_note: String(formData.get("customer_note") ?? ""),
    }, online ? PAYMENT_METHOD_ID : undefined);
  } catch (err) {
    return { error: err instanceof WooError ? err.message : "Could not place your order. Please try again." };
  }

  // Store API checkout creates a guest order; link it to the logged-in customer
  // and remember their addresses for next time.
  if (session) {
    try {
      await assignOrderToCustomer(result.order_id, session.customerId);
      if (formData.get("save_address") === "on") {
        await updateCustomer(session.customerId, { billing, shipping });
      }
    } catch (err) {
      console.error("Order placed but linking to customer failed", err);
    }
  }

  await clearCartToken();
  const key = encodeURIComponent(result.order_key);
  // Online payment: the order waits as "Pending payment" until Razorpay confirms.
  redirect(online ? `/pay/${result.order_id}?key=${key}` : `/order-received/${result.order_id}?key=${key}`);
}
