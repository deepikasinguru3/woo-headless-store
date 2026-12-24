import "server-only";
import { cookies } from "next/headers";
import { fetchCart, type CartResponse } from "@/lib/woo/store-api";
import type { Cart } from "@/lib/woo/types";

/** The WooCommerce Cart-Token lives in an httpOnly cookie. */
const COOKIE = "store_cart";

export async function getCartToken() {
  return (await cookies()).get(COOKIE)?.value;
}

/** Only callable from Server Actions / Route Handlers (cookies are read-only during render). */
export async function saveCartToken(token: string) {
  if (!token) return;
  (await cookies()).set(COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 2, // WooCommerce cart tokens last 48h by default
  });
}

export async function clearCartToken() {
  (await cookies()).delete(COOKIE);
}

/** Persist the token returned by a cart mutation and hand back the cart. */
export async function persist({ cart, token }: CartResponse): Promise<Cart> {
  await saveCartToken(token);
  return cart;
}

/** Read the current visitor's cart during render. Returns null when there is none yet. */
export async function readCart(): Promise<Cart | null> {
  const token = await getCartToken();
  if (!token) return null;
  try {
    return (await fetchCart(token)).cart;
  } catch {
    return null; // expired token: treated as an empty cart until the next mutation
  }
}
