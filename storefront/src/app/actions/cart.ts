"use server";

import { refresh } from "next/cache";
import { cartApi, WooError } from "@/lib/woo/store-api";
import { getCartToken, persist } from "@/lib/cart-session";

export interface ActionState {
  ok?: boolean;
  error?: string;
  message?: string;
}

function errorState(err: unknown): ActionState {
  if (err instanceof WooError) return { error: err.message };
  console.error(err);
  return { error: "Something went wrong. Please try again." };
}

export async function addToCart(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const id = Number(formData.get("id"));
  const quantity = Math.max(1, Number(formData.get("quantity") ?? 1));
  const variation = JSON.parse(String(formData.get("variation") || "[]")) as {
    attribute: string;
    value: string;
  }[];
  if (!id) return { error: "Please choose an option first." };

  try {
    await persist(await cartApi.addItem(await getCartToken(), id, quantity, variation));
    refresh();
    return { ok: true, message: "Added to cart" };
  } catch (err) {
    return errorState(err);
  }
}

export async function updateCartItem(formData: FormData) {
  const key = String(formData.get("key"));
  const quantity = Number(formData.get("quantity"));
  const token = await getCartToken();
  if (quantity <= 0) await persist(await cartApi.removeItem(token, key));
  else await persist(await cartApi.updateItem(token, key, quantity));
  refresh();
}

export async function removeCartItem(formData: FormData) {
  await persist(await cartApi.removeItem(await getCartToken(), String(formData.get("key"))));
  refresh();
}

export async function applyCoupon(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const code = String(formData.get("code") ?? "").trim();
  if (!code) return { error: "Enter a coupon code." };
  try {
    await persist(await cartApi.applyCoupon(await getCartToken(), code));
    refresh();
    return { ok: true, message: `Coupon "${code}" applied` };
  } catch (err) {
    return errorState(err);
  }
}

export async function removeCoupon(formData: FormData) {
  await persist(await cartApi.removeCoupon(await getCartToken(), String(formData.get("code"))));
  refresh();
}
