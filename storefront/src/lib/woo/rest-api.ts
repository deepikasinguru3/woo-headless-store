import "server-only";
import crypto from "node:crypto";
import OAuth from "oauth-1.0a";
import { connection } from "next/server";
import { config } from "@/lib/config";
import { decodeEntities } from "@/lib/format";
import { WooError } from "./store-api";
import type { Address, BillingAddress, RestCustomer, RestOrder } from "./types";

/**
 * WooCommerce REST API v3 client (wc/v3), for orders and customers.
 *
 * Uses the consumer key/secret, so it must only ever run on the server.
 * Over HTTPS WooCommerce accepts HTTP Basic auth. Over plain HTTP (local
 * development) it requires OAuth 1.0a signatures, which this client adds.
 */

const hmacSha256 = (base: string, key: string) =>
  crypto.createHmac("sha256", key).update(base).digest("base64");

function buildUrl(path: string, query: Record<string, string>) {
  const url = new URL(`${config.wordpressUrl}/wp-json/wc/v3${path}`);
  for (const [k, v] of Object.entries(query)) url.searchParams.set(k, v);
  return url;
}

type AuthMode = "basic" | "query" | "oauth";

function authorize(method: string, url: URL, mode: AuthMode): Record<string, string> {
  if (mode === "basic") {
    return {
      Authorization:
        "Basic " + Buffer.from(`${config.consumerKey}:${config.consumerSecret}`).toString("base64"),
    };
  }
  if (mode === "query") {
    // Fallback for hosts that strip the Authorization header (common on shared hosting).
    url.searchParams.set("consumer_key", config.consumerKey);
    url.searchParams.set("consumer_secret", config.consumerSecret);
    return {};
  }
  // OAuth 1.0a one-legged signature, required by WooCommerce over plain HTTP.
  const signer = new OAuth({
    consumer: { key: config.consumerKey, secret: config.consumerSecret },
    signature_method: "HMAC-SHA256",
    hash_function: hmacSha256,
  });
  const authData = signer.authorize({ url: url.toString(), method });
  for (const [k, v] of Object.entries(authData)) url.searchParams.set(k, String(v));
  return {};
}

async function rest<T>(
  method: "GET" | "POST" | "PUT" | "DELETE",
  path: string,
  { query = {}, body }: { query?: Record<string, string>; body?: unknown } = {},
): Promise<T> {
  // Signed requests use a random nonce and the current time, and always return
  // private data, so they must run at request time, never during prerendering.
  await connection();

  const https = config.wordpressUrl.startsWith("https:");
  const modes: AuthMode[] = !https
    ? ["oauth"]
    : process.env.WOO_AUTH_IN_QUERY === "true"
      ? ["query"]
      : ["basic", "query"];

  let res: Response | undefined;
  for (const mode of modes) {
    const url = buildUrl(path, query);
    const headers = authorize(method, url, mode);
    res = await fetch(url, {
      method,
      cache: "no-store",
      headers: {
        Accept: "application/json",
        ...(body ? { "Content-Type": "application/json" } : {}),
        ...headers,
      },
      body: body ? JSON.stringify(body) : undefined,
    });
    // 401 with Basic auth usually means the host dropped the header: retry with query auth.
    if (res.status !== 401) break;
  }

  if (!res!.ok) {
    let message = `WooCommerce REST request failed (${res!.status})`;
    let code = "woo_rest_error";
    try {
      const json = await res!.json();
      message = json.message ?? message;
      code = json.code ?? code;
    } catch {
      /* ignore */
    }
    throw new WooError(decodeEntities(message.replace(/<[^>]*>/g, "")).trim(), res!.status, code);
  }
  return (await res!.json()) as T;
}

// ---- Orders ---------------------------------------------------------------

export function getOrder(id: number) {
  return rest<RestOrder>("GET", `/orders/${id}`);
}

export function getCustomerOrders(customerId: number, page = 1) {
  return rest<RestOrder[]>("GET", "/orders", {
    query: { customer: String(customerId), per_page: "20", page: String(page) },
  });
}

export function updateOrder(id: number, data: Record<string, unknown>) {
  return rest<RestOrder>("PUT", `/orders/${id}`, { body: data });
}

export function assignOrderToCustomer(orderId: number, customerId: number) {
  return rest<RestOrder>("PUT", `/orders/${orderId}`, { body: { customer_id: customerId } });
}

// ---- Customers ------------------------------------------------------------

export function getCustomer(id: number) {
  return rest<RestCustomer>("GET", `/customers/${id}`);
}

export function createCustomer(data: {
  email: string;
  first_name: string;
  last_name: string;
  password: string;
}) {
  return rest<RestCustomer>("POST", "/customers", { body: { ...data, username: data.email } });
}

export function updateCustomer(
  id: number,
  data: Partial<{ first_name: string; last_name: string; billing: Partial<BillingAddress>; shipping: Partial<Address> }>,
) {
  return rest<RestCustomer>("PUT", `/customers/${id}`, { body: data });
}

// ---- Customer login (headless mu-plugin) -----------------------------------

/**
 * Checks a customer's email/username and password against WordPress, using the
 * endpoint added by wordpress/mu-plugins/headless-store.php. Returns the
 * WordPress user id on success, or null on bad credentials.
 */
export async function verifyCustomerLogin(login: string, password: string) {
  const res = await fetch(`${config.wordpressUrl}/wp-json/headless/v1/login`, {
    method: "POST",
    cache: "no-store",
    headers: {
      "Content-Type": "application/json",
      "X-Headless-Secret": config.headlessSecret,
    },
    body: JSON.stringify({ login, password }),
  });
  if (res.status === 401) return null;
  if (!res.ok) throw new WooError(`Login check failed (${res.status})`, res.status, "login_failed");
  const data = (await res.json()) as { id: number; email: string; first_name: string; last_name: string };
  return data;
}
