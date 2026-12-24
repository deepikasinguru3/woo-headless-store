"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { updateCustomer } from "@/lib/woo/rest-api";
import { WooError } from "@/lib/woo/store-api";
import { getSession } from "@/lib/session";
import type { ActionState } from "./cart";

const FIELDS = ["first_name", "last_name", "company", "address_1", "address_2", "city", "state", "postcode", "country", "phone"];

export async function saveAddresses(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const session = await getSession();
  if (!session) redirect("/account/login");

  const pick = (prefix: string) =>
    Object.fromEntries(FIELDS.map((f) => [f, String(formData.get(`${prefix}_${f}`) ?? "").trim()]));

  try {
    await updateCustomer(session.customerId, {
      billing: { ...pick("billing"), email: String(formData.get("billing_email") ?? session.email) },
      shipping: pick("shipping"),
    });
    refresh();
    return { ok: true, message: "Addresses saved" };
  } catch (err) {
    return { error: err instanceof WooError ? err.message : "Could not save your addresses." };
  }
}
