import "server-only";

function required(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(
      `Missing environment variable ${name}. Copy .env.example to .env.local and fill it in.`,
    );
  }
  return value;
}

export const config = {
  /** Base URL of the WordPress + WooCommerce install, no trailing slash. */
  get wordpressUrl() {
    return required("WORDPRESS_URL").replace(/\/+$/, "");
  },
  /** REST API v3 credentials (WooCommerce → Settings → Advanced → REST API). */
  get consumerKey() {
    return required("WOO_CONSUMER_KEY");
  },
  get consumerSecret() {
    return required("WOO_CONSUMER_SECRET");
  },
  /** Shared secret between Next.js and the headless mu-plugin (login check). */
  get headlessSecret() {
    return required("HEADLESS_SECRET");
  },
  /** Secret used to sign the customer session cookie. 32+ random characters. */
  get sessionSecret() {
    return required("SESSION_SECRET");
  },
  /** Secret configured on the WooCommerce webhooks that trigger revalidation. */
  get webhookSecret() {
    return required("WOO_WEBHOOK_SECRET");
  },
  /** Payment method used by checkout until a real gateway is added. */
  get paymentMethod() {
    return process.env.WOO_PAYMENT_METHOD || "cod";
  },
  get storeName() {
    return process.env.NEXT_PUBLIC_STORE_NAME || "Store";
  },
};
