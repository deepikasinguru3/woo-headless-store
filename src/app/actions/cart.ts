"use server";

import { refresh } from "next/cache";
import * as cart from "@/lib/data/cart";

export interface ActionState {
  ok?: boolean;
  error?: string;
  message?: string;
}

function fail(err: unknown): ActionState {
  if (err instanceof cart.CartError) return { error: err.message };
  console.error(err);
  return { error: "Something went wrong. Please try again." };
}

export async function addToCart(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const productId = Number(formData.get("productId"));
  const variantId = Number(formData.get("variantId")) || null;
  const quantity = Math.max(1, Number(formData.get("quantity")) || 1);
  if (!productId) return { error: "Product not found." };
  try {
    await cart.addToCart(productId, variantId, quantity);
    refresh();
    return { ok: true, message: "Added to cart" };
  } catch (err) {
    return fail(err);
  }
}

export async function updateCartItem(formData: FormData) {
  await cart.setQuantity(String(formData.get("key")), Number(formData.get("quantity")) || 0);
  refresh();
}

export async function removeCartItem(formData: FormData) {
  await cart.setQuantity(String(formData.get("key")), 0);
  refresh();
}

export async function applyCoupon(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const code = String(formData.get("code") ?? "").trim();
  if (!code) return { error: "Enter a coupon code." };
  try {
    const applied = await cart.applyCoupon(code);
    refresh();
    return { ok: true, message: `Coupon ${applied} applied` };
  } catch (err) {
    return fail(err);
  }
}

export async function removeCoupon() {
  await cart.removeCoupon();
  refresh();
}
