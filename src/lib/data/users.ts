import "server-only";
import bcrypt from "bcryptjs";
import { db } from "@/lib/db";
import type { Address, BillingAddress, User } from "@/lib/types";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function toUser(r: any): User {
  return {
    id: r.id,
    email: r.email,
    firstName: r.firstName,
    lastName: r.lastName,
    role: r.role === "admin" ? "admin" : "customer",
    billing: r.billing ?? {},
    shipping: r.shipping ?? {},
    createdAt: r.createdAt instanceof Date ? r.createdAt.toISOString() : String(r.createdAt),
  };
}

export class UserError extends Error {}

export async function createUser(data: {
  email: string;
  password: string;
  firstName: string;
  lastName: string;
  role?: "customer" | "admin";
}): Promise<User> {
  const sql = await db();
  const email = data.email.trim().toLowerCase();
  if (!/^\S+@\S+\.\S+$/.test(email)) throw new UserError("Enter a valid email address.");
  if (data.password.length < 8) throw new UserError("Password must be at least 8 characters.");
  const hash = await bcrypt.hash(data.password, 10);
  const rows = await sql`
    insert into users (email, password_hash, first_name, last_name, role, billing)
    values (${email}, ${hash}, ${data.firstName.trim()}, ${data.lastName.trim()}, ${data.role ?? "customer"},
            ${sql.json({ email, first_name: data.firstName.trim(), last_name: data.lastName.trim() })})
    on conflict (email) do nothing
    returning *
  `;
  if (!rows.length) throw new UserError("An account with this email already exists. Try logging in.");
  return toUser(rows[0]);
}

export async function verifyLogin(email: string, password: string): Promise<User | null> {
  const sql = await db();
  const [row] = await sql`select * from users where email = ${email.trim().toLowerCase()}`;
  if (!row) {
    await bcrypt.hash(password, 10); // same work as a real check, so timing doesn't reveal which emails exist
    return null;
  }
  return (await bcrypt.compare(password, row.passwordHash)) ? toUser(row) : null;
}

export async function getUser(id: number): Promise<User | null> {
  const sql = await db();
  const [row] = await sql`select * from users where id = ${id}`;
  return row ? toUser(row) : null;
}

export async function updateAddresses(id: number, billing: Partial<BillingAddress>, shipping: Partial<Address>) {
  const sql = await db();
  await sql`update users set billing = ${sql.json(billing)}, shipping = ${sql.json(shipping)} where id = ${id}`;
}

export async function adminExists() {
  const sql = await db();
  const [row] = await sql`select exists(select 1 from users where role = 'admin') as exists`;
  return Boolean(row.exists);
}
