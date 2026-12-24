"use server";

import { redirect } from "next/navigation";
import { createCustomer, verifyCustomerLogin } from "@/lib/woo/rest-api";
import { WooError } from "@/lib/woo/store-api";
import { createSession, destroySession } from "@/lib/session";
import type { ActionState } from "./cart";

function safeNext(value: FormDataEntryValue | null) {
  const next = String(value ?? "");
  return next.startsWith("/") && !next.startsWith("//") ? next : "/account";
}

export async function login(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const email = String(formData.get("email") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  if (!email || !password) return { error: "Enter your email and password." };

  let user;
  try {
    user = await verifyCustomerLogin(email, password);
  } catch (err) {
    console.error(err);
    return { error: "Login is unavailable right now. Please try again." };
  }
  if (!user) return { error: "Incorrect email or password." };

  await createSession({
    customerId: user.id,
    email: user.email,
    name: [user.first_name, user.last_name].filter(Boolean).join(" ") || user.email,
  });
  redirect(safeNext(formData.get("next")));
}

export async function register(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const data = {
    first_name: String(formData.get("first_name") ?? "").trim(),
    last_name: String(formData.get("last_name") ?? "").trim(),
    email: String(formData.get("email") ?? "").trim().toLowerCase(),
    password: String(formData.get("password") ?? ""),
  };
  if (!data.first_name || !data.email) return { error: "Name and email are required." };
  if (!/^\S+@\S+\.\S+$/.test(data.email)) return { error: "Enter a valid email address." };
  if (data.password.length < 8) return { error: "Password must be at least 8 characters." };

  let customer;
  try {
    customer = await createCustomer(data);
  } catch (err) {
    if (err instanceof WooError && err.code === "registration-error-email-exists") {
      return { error: "An account with this email already exists. Try logging in." };
    }
    if (err instanceof WooError) return { error: err.message };
    console.error(err);
    return { error: "Could not create your account. Please try again." };
  }

  await createSession({
    customerId: customer.id,
    email: customer.email,
    name: `${customer.first_name} ${customer.last_name}`.trim() || customer.email,
  });
  redirect(safeNext(formData.get("next")));
}

export async function logout() {
  await destroySession();
  redirect("/");
}
