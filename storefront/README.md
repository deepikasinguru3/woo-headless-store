# Storefront (Next.js)

Customer-facing website for the headless WooCommerce store. See `../README.md` for the full setup.

```bash
cp .env.example .env.local   # fill in WordPress URL + REST API keys
npm install
npm run dev                  # http://localhost:3000
npm run mock                 # optional: mock WooCommerce on :8787 (no WordPress needed)
```

Key files:

- `src/lib/woo/store-api.ts`: catalog (cached) and cart/checkout (Store API)
- `src/lib/woo/rest-api.ts`: orders, customers, login (REST API v3, server-only)
- `src/lib/cart-session.ts` / `src/lib/session.ts`: cart token and customer session cookies
- `src/app/actions/*`: Server Actions for cart, checkout, auth, account
- `src/app/api/revalidate/route.ts`: WooCommerce webhook → cache refresh
