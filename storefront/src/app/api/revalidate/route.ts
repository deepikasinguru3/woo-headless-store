import crypto from "node:crypto";
import { revalidateTag } from "next/cache";
import { config } from "@/lib/config";

/**
 * Target for WooCommerce webhooks (WooCommerce → Settings → Advanced → Webhooks).
 * Create webhooks for "Product created/updated/deleted/restored" and
 * "Order created" (stock changes) pointing at https://<storefront>/api/revalidate
 * with the same secret as WOO_WEBHOOK_SECRET.
 */
export async function POST(request: Request) {
  const body = await request.text();
  const signature = request.headers.get("x-wc-webhook-signature");
  const topic = request.headers.get("x-wc-webhook-topic") ?? "";

  // WooCommerce sends an unsigned "ping" (webhook_id=…) when a webhook is saved.
  if (!topic && body.startsWith("webhook_id=")) {
    return Response.json({ ok: true, ping: true });
  }

  const expected = crypto.createHmac("sha256", config.webhookSecret).update(body).digest("base64");
  const valid =
    !!signature &&
    signature.length === expected.length &&
    crypto.timingSafeEqual(Buffer.from(signature), Buffer.from(expected));
  if (!valid) {
    return Response.json({ ok: false, error: "Invalid signature" }, { status: 401 });
  }

  const revalidated: string[] = [];
  if (topic.startsWith("product.") || topic.startsWith("order.")) {
    // Product data, prices and stock levels all live under the "products" tag;
    // category product counts change too.
    revalidateTag("products", "max");
    revalidateTag("categories", "max");
    revalidated.push("products", "categories");
  }

  return Response.json({ ok: true, topic, revalidated });
}
