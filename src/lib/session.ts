import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { SignJWT, jwtVerify } from "jose";
import { createHash } from "node:crypto";

/** Signed JWT session cookie for customers and admins. */

const COOKIE = "store_session";
const MAX_AGE = 60 * 60 * 24 * 7; // 7 days

export interface Session {
  userId: number;
  email: string;
  name: string;
  role: "customer" | "admin";
}

function key() {
  const secret = process.env.SESSION_SECRET;
  if (secret && secret.length >= 32) return new TextEncoder().encode(secret);
  // No SESSION_SECRET set: derive one from the (secret) database URL so a fresh
  // Vercel deploy works without extra setup. Setting SESSION_SECRET is still better.
  const dbUrl = process.env.DATABASE_URL || process.env.POSTGRES_URL;
  if (!dbUrl) throw new Error("Set SESSION_SECRET (32+ random characters) or connect a database.");
  return new Uint8Array(createHash("sha256").update(`session-key:${dbUrl}`).digest());
}

export async function createSession(session: Session) {
  const token = await new SignJWT({ ...session })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(`${MAX_AGE}s`)
    .sign(key());
  (await cookies()).set(COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: MAX_AGE,
  });
}

export async function getSession(): Promise<Session | null> {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, key());
    return {
      userId: Number(payload.userId),
      email: String(payload.email),
      name: String(payload.name),
      role: payload.role === "admin" ? "admin" : "customer",
    };
  } catch {
    return null;
  }
}

export async function destroySession() {
  (await cookies()).delete(COOKIE);
}

/** Use at the top of every admin page and admin Server Action. */
export async function requireAdmin(next = "/admin"): Promise<Session> {
  const session = await getSession();
  if (!session) redirect(`/account/login?next=${encodeURIComponent(next)}`);
  if (session.role !== "admin") redirect("/");
  return session;
}

export async function requireCustomer(next = "/account"): Promise<Session> {
  const session = await getSession();
  if (!session) redirect(`/account/login?next=${encodeURIComponent(next)}`);
  return session;
}
