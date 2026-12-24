"use server";

import { redirect } from "next/navigation";
import { updateTag } from "next/cache";
import { getCartId, clearCartCookie } from "@/lib/data/cart";
import { OrderError, placeOrder as createOrder } from "@/lib/data/orders";
import { updateAddresses } from "@/lib/data/users";
import { getSession } from "@/lib/session";
import type { Address, BillingAddress } from "@/lib/types";
import type { ActionState } from "./cart";

const FIELDS = ["first_name", "last_name", "company", "address_1", "address_2", "city", "state", "postcode", "country", "phone"] as const;

function pick(formData: FormData, prefix: string) {
  return Object.fromEntries(FIELDS.map((f) => [f, String(formData.get(`${prefix}_${f}`) ?? "").trim()])) as unknown as Address;
}

export async function placeOrder(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const cartId = await getCartId();
  if (!cartId) return { error: "Your cart is empty." };

  const billing = { ...pick(formData, "billing"), email: String(formData.get("billing_email") ?? "").trim().toLowerCase() } as BillingAddress;
  const shipping = formData.get("ship_to_different") === "on" ? pick(formData, "shipping") : { ...billing, email: undefined };
  delete (shipping as Partial<BillingAddress>).email;

  const missing = (["first_name", "last_name", "address_1", "city", "postcode", "country", "email", "phone"] as const).filter((f) => !billing[f]);
  if (missing.length) return { error: `Please fill in: ${missing.map((f) => f.replace("_", " ")).join(", ")}.` };
  if (!/^\S+@\S+\.\S+$/.test(billing.email)) return { error: "Enter a valid email address." };

  const session = await getSession();
  let result;
  try {
    result = await createOrder({
      cartId,
      billing,
      shipping,
      customerNote: String(formData.get("customer_note") ?? "").slice(0, 1000),
      userId: session?.userId ?? null,
    });
  } catch (err) {
    if (err instanceof OrderError) return { error: err.message };
    console.error(err);
    return { error: "Could not place your order. Please try again." };
  }

  // Stock levels changed: refresh cached product pages straight away.
  updateTag("products");

  if (session && formData.get("save_address") === "on") {
    await updateAddresses(session.userId, billing, shipping).catch(console.error);
  }
  await clearCartCookie();
  redirect(`/order-received/${result.id}?key=${result.orderKey}`);
}
