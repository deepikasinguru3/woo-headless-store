# Next.js Store

A complete online store built only with **Next.js**: a customer website and an admin portal in one app, with a **Postgres** database. It deploys to **Vercel** with a free **Neon** database. No WordPress and no separate server.

## Features

**Customer website**
- Home page (featured, latest, on sale, categories), shop page with search, sorting and pagination
- Category pages with subcategories, product pages with image gallery and options (sizes/colours, each with its own stock and price)
- Cart with stock checks, coupons and free-shipping threshold
- Checkout (Cash on delivery for now) and order confirmation page
- Customer accounts: register, log in, order history, saved addresses that prefill checkout

**Admin portal** (`/admin`)
- Dashboard: revenue, orders to process, low-stock alerts, recent orders
- Products: add/edit/delete, prices and sale prices, SKU, stock, options, images (upload or URL), draft/published, featured
- Categories (with subcategories), inventory (quick stock editing)
- Orders: search, filter by status, change status (cancel/refund puts stock back), private notes
- Customers: list with orders and total spent
- Coupons: percent or fixed, minimum order, usage limit, expiry, on/off
- Settings: store name, shipping charge, free shipping threshold, low-stock level

Database tables are created automatically on first use, so there's no migration step.

## Deploy to Vercel (free)

1. **Push this code to GitHub.**
2. Go to **vercel.com** and choose **Add New → Project**. Import the repository and click **Deploy**. The first deploy works without a database: the site shows a "not connected" message.
3. In the project, open **Storage → Create Database → Neon** (free) and connect it to the project. Vercel adds `DATABASE_URL` for you.
4. *(Optional, for image uploads)* **Storage → Create → Blob**, then connect it. Without Blob you can still paste image URLs.
5. Go to **Deployments**, open the latest deployment's **⋯** menu, and click **Redeploy** so the new settings take effect.
6. Open `https://YOUR-PROJECT.vercel.app/setup` to create your **admin account** (and optionally sample products). This page only works once.
7. Manage the store at `https://YOUR-PROJECT.vercel.app/admin`.

Every `git push` to GitHub redeploys the site automatically.

### Environment variables

| Name | Required | Notes |
|---|---|---|
| `DATABASE_URL` | yes | Added automatically by the Neon integration (`POSTGRES_URL` also works) |
| `SESSION_SECRET` | recommended | 32+ random characters, used to sign login cookies. If it's missing, a key derived from the database URL is used |
| `BLOB_READ_WRITE_TOKEN` | no | Added by Vercel Blob; enables image upload in the admin portal |
| `NEXT_PUBLIC_CURRENCY` | no | Default `INR` |
| `NEXT_PUBLIC_LOCALE` | no | Default `en-IN` |

Generate a session secret: `node -e "console.log(require('crypto').randomBytes(32).toString('base64url'))"`

## Run on your computer

You need Node.js 20+ and a Postgres database. The easiest option is to reuse your Neon database's connection string from the Vercel or Neon dashboard.

```bash
npm install
cp .env.example .env.local   # then put your DATABASE_URL in it
npm run dev                  # http://localhost:3000, then open /setup the first time
```

## Project structure

```
src/
  app/
    (store)/        customer website: home, shop, category, product, cart, checkout, account
    admin/          admin portal pages, forms and Server Actions (all protected by requireAdmin)
    setup/          one-time first-admin setup
    actions/        Server Actions for cart, checkout, login/registration
  lib/
    db.ts           Postgres connection + automatic table creation
    data/           catalog (cached), cart, orders, users, admin queries, sample data
    session.ts      signed login cookie, requireAdmin / requireCustomer
  components/       shared UI
```

Money is stored as whole paise (₹499.50 is stored as 49950) to avoid rounding errors. Catalog pages are cached and refreshed instantly when an admin edits a product or a customer places an order.

## Next steps

- **Payments:** add Razorpay or Stripe in `src/app/actions/checkout.ts` (create the payment before `placeOrder`, then mark the order paid).
- **Order emails:** send confirmation emails with a service such as Resend after an order is placed.
- **Commercial use:** Vercel's free Hobby plan is for non-commercial use, so move to Vercel Pro before selling for real.
