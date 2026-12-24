# Headless WooCommerce store (WordPress + Next.js)

```
woo-headless-store/
├── wordpress/      Backend + admin portal: WordPress, WooCommerce, MySQL (Docker)
│   ├── docker-compose.yml
│   ├── setup.sh                     installs WooCommerce, sample data, API keys, webhooks
│   └── mu-plugins/headless-store.php  login check, redirects shoppers to Next.js
└── storefront/     Customer-facing website: Next.js 16 (App Router, Tailwind)
```

**Admin portal** = WooCommerce in wp-admin (products, categories, stock, orders, customers, coupons, shipping, tax, reports).
**Storefront** = Next.js, talking to WooCommerce on the server only. The browser never sees API keys.

## Run it locally (one command)

Requirements: **Docker Desktop** (running) and **Node.js 22 LTS**. On Windows, also **Git for Windows** (use the "Git Bash" app).

```bash
cd woo-headless-store
./start.sh
```

The first run takes 5–10 minutes. The script:
1. checks Docker and Node, and tells you exactly what to install if something is missing
2. generates secrets (`wordpress/.env`) and starts WordPress + MySQL in Docker
3. installs WooCommerce with sample data, a REST API key and webhooks
4. writes `storefront/.env.local` for you, installs packages and tests the connection
5. starts the website

Then open:
- Customer website: http://localhost:3000
- Admin portal: http://localhost:8080/wp-admin (admin / admin123)

To start again later, run `./start.sh` again (it takes a few seconds). Press Ctrl+C to stop the website; `cd wordpress && docker compose stop` stops WordPress.

Sample data: 6 products in 3 categories (a T-shirt with sizes, one on sale, one out of stock, one low stock), coupon `SAVE10`, $5 flat-rate shipping, Cash on delivery.

**Start over from scratch:** `cd wordpress && docker compose down -v && rm .env ../storefront/.env.local`, then run `./start.sh`.

**No Docker?** `cd storefront && npm install && npm run mock` starts a mock WooCommerce. In another terminal, copy `.env.example` to `.env.local`, set `WORDPRESS_URL=http://localhost:8787`, and run `npm run dev`. Demo login: jane@example.com / password123.

## What's built

| Area | Storefront page | Powered by |
|---|---|---|
| Home (hero, categories, latest, on sale) | `/` | Store API, cached |
| Catalog with search, sort, pagination | `/shop?q=&sort=&page=` | Store API, cached |
| Category pages with subcategories | `/category/[slug]` | Store API, cached |
| Product page: gallery, price/sale, stock, variations, related, JSON-LD | `/product/[slug]` | Store API, cached |
| Cart: quantities, remove, coupons, totals | `/cart` | Store API + Cart-Token cookie |
| Checkout: billing/shipping, shipping rates, notes, place order | `/checkout` | Store API checkout (COD) |
| Order confirmation (protected by order key) | `/order-received/[id]` | REST API v3 |
| Register / log in / log out | `/account/register`, `/account/login` | REST v3 + mu-plugin |
| Order history and order details | `/account`, `/account/orders/[id]` | REST v3 |
| Saved addresses (prefill checkout) | `/account/addresses` | REST v3 |
| Instant cache refresh when products change | `POST /api/revalidate` | WooCommerce webhooks |

### How the pieces talk

- **Catalog** (`src/lib/woo/store-api.ts`) uses the public Store API with `"use cache"` + `cacheTag("products")`. Pages are prerendered and refreshed hourly, or immediately when a WooCommerce webhook hits `/api/revalidate`.
- **Cart.** The Store API identifies a cart by its `Cart-Token` header. The token is kept in an httpOnly cookie, and every cart call goes through Server Actions. Requests that carry a Cart-Token skip WooCommerce's nonce check, so no CORS or nonce handling is needed.
- **Orders and customers** (`src/lib/woo/rest-api.ts`) use REST API v3 with your consumer key and secret: Basic auth over HTTPS, OAuth 1.0a signatures over plain HTTP (local).
- **Customer login.** The storefront asks WordPress to check the password through `headless/v1/login` (mu-plugin, protected by `HEADLESS_SECRET`, rate-limited), then keeps its own signed session cookie.
- **Checkout** creates the order through the Store API. If the shopper is logged in, the order is then attached to their customer account and their addresses are saved.

## Going live

1. Host WordPress on HTTPS (e.g. `admin.yourstore.com`) and the storefront on Vercel or any Node host.
2. Set `HEADLESS_FRONTEND_URL` in wp-config.php so stray WordPress page views redirect to the storefront. Remove `HEADLESS_ALLOW_LOCAL_WEBHOOKS`.
3. Generate new secrets (`openssl rand -base64 32`) for `HEADLESS_SECRET`, `SESSION_SECRET` and `WOO_WEBHOOK_SECRET`.
4. Create REST API keys in WooCommerce → Settings → Advanced → REST API (Read/Write, on an admin user).
5. Point the webhooks (WooCommerce → Settings → Advanced → Webhooks) at `https://yourstore.com/api/revalidate`.
6. Give staff the **Shop Manager** role, not Administrator.

## Payments (Razorpay + Cash on delivery)

Customers choose **Pay online** (UPI, cards, netbanking, wallets via Razorpay) or **Cash on delivery** at checkout.

How online payment works:
1. The order is placed in WooCommerce with the *Razorpay (headless storefront)* method and waits as **Pending payment**.
2. The customer lands on `/pay/<order>` and pays in Razorpay's window.
3. The storefront checks the payment **on the server**: Razorpay's signature, plus the amount, currency and order fetched from Razorpay's API. It captures the payment if needed, then marks the WooCommerce order paid. That moves it to **Processing**, reduces stock and sends WooCommerce's emails.
4. A Razorpay **webhook** confirms the order too, in case the customer closes the tab right after paying.
5. Unpaid orders are cancelled automatically after WooCommerce's *Hold stock* time (set to 30 minutes by `setup.sh`), which releases the stock. A customer can retry payment from the order page until then.

Set up:
1. Create a Razorpay account. In **Test mode**, go to **Account & Settings → API Keys → Generate Key**.
2. Add to the storefront settings (`storefront/.env.local` locally, Vercel → Settings → Environment Variables online):
   `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`
3. Razorpay → **Webhooks → Add**: URL `https://YOUR-SITE/api/razorpay/webhook`, events `payment.captured` and `order.paid`, and a secret. Put the same secret in `RAZORPAY_WEBHOOK_SECRET`.
4. In WordPress, **WooCommerce → Settings → Payments**: *Razorpay (headless storefront)* must be enabled. `setup.sh` does this for you.
5. Test with Razorpay's test cards/UPI, then switch to **live keys** to take real money.

Refunds for online orders are made in the Razorpay dashboard. Then set the WooCommerce order to *Refunded*.

Without Razorpay keys, checkout offers Cash on delivery only.
