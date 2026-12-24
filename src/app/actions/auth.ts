"use server";

import { redirect } from "next/navigation";
import { createUser, updateAddresses, UserError, verifyLogin, adminExists } from "@/lib/data/users";
import { createSession, destroySession, getSession } from "@/lib/session";
import type { Address, BillingAddress } from "@/lib/types";
import type { ActionState } from "./cart";

function safeNext(value: FormDataEntryValue | null, fallback: string) {
  const next = String(value ?? "");
  return next.startsWith("/") && !next.startsWith("//") ? next : fallback;
}

export async function login(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const email = String(formData.get("email") ?? "");
  const password = String(formData.get("password") ?? "");
  if (!email || !password) return { error: "Enter your email and password." };

  const user = await verifyLogin(email, password);
  if (!user) return { error: "Incorrect email or password." };

  await createSession({
    userId: user.id,
    email: user.email,
    name: `${user.firstName} ${user.lastName}`.trim() || user.email,
    role: user.role,
  });
  redirect(safeNext(formData.get("next"), user.role === "admin" ? "/admin" : "/account"));
}

export async function register(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const firstName = String(formData.get("first_name") ?? "").trim();
  if (!firstName) return { error: "Enter your first name." };
  let user;
  try {
    user = await createUser({
      email: String(formData.get("email") ?? ""),
      password: String(formData.get("password") ?? ""),
      firstName,
      lastName: String(formData.get("last_name") ?? ""),
    });
  } catch (err) {
    if (err instanceof UserError) return { error: err.message };
    console.error(err);
    return { error: "Could not create your account. Please try again." };
  }
  await createSession({ userId: user.id, email: user.email, name: `${user.firstName} ${user.lastName}`.trim(), role: "customer" });
  redirect(safeNext(formData.get("next"), "/account"));
}

export async function logout() {
  await destroySession();
  redirect("/");
}

const FIELDS = ["first_name", "last_name", "company", "address_1", "address_2", "city", "state", "postcode", "country", "phone"];

export async function saveAddresses(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const session = await getSession();
  if (!session) redirect("/account/login?next=/account/addresses");
  const pick = (prefix: string) => Object.fromEntries(FIELDS.map((f) => [f, String(formData.get(`${prefix}_${f}`) ?? "").trim()]));
  await updateAddresses(
    session.userId,
    { ...pick("billing"), email: String(formData.get("billing_email") ?? session.email) } as BillingAddress,
    pick("shipping") as unknown as Address,
  );
  return { ok: true, message: "Addresses saved" };
}

/** First-run setup: creates the admin account (only while none exists) and optional sample data. */
export async function setupStore(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const { seedSampleData } = await import("@/lib/data/seed");
  const { db } = await import("@/lib/db");
  const { updateTag } = await import("next/cache");

  if (await adminExists()) return { error: "This store is already set up. Log in instead." };
  const storeName = String(formData.get("store_name") ?? "").trim() || "My Store";
  let user;
  try {
    user = await createUser({
      email: String(formData.get("email") ?? ""),
      password: String(formData.get("password") ?? ""),
      firstName: String(formData.get("first_name") ?? "Admin"),
      lastName: String(formData.get("last_name") ?? ""),
      role: "admin",
    });
  } catch (err) {
    if (err instanceof UserError) return { error: err.message };
    console.error(err);
    return { error: "Could not create the admin account. Check the database connection." };
  }

  const sql = await db();
  await sql`insert into settings (key, value) values ('store', ${sql.json({ storeName })})
            on conflict (key) do update set value = settings.value || excluded.value`;
  if (formData.get("sample") === "on") await seedSampleData();
  updateTag("products");
  updateTag("categories");
  updateTag("settings");

  await createSession({ userId: user.id, email: user.email, name: user.firstName || user.email, role: "admin" });
  redirect("/admin");
}
