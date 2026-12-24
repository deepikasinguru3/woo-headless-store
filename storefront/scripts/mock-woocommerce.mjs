#!/usr/bin/env node
/**
 * Mock WooCommerce backend for frontend development without WordPress.
 *
 *   npm run mock            # http://localhost:8787
 *   WORDPRESS_URL=http://localhost:8787 npm run dev
 *
 * Implements the subset of the Store API (wc/store/v1), REST API (wc/v3) and
 * the headless login endpoint that this storefront uses, with in-memory data.
 * Like real WooCommerce, cart mutations require a Cart-Token header.
 * Demo customer: jane@example.com / password123 · coupon: SAVE10
 */
import http from "node:http";
import crypto from "node:crypto";
import zlib from "node:zlib";

const PORT = Number(process.env.MOCK_PORT || 8787);
const BASE = `http://localhost:${PORT}`;
const SECRET = process.env.HEADLESS_SECRET || "change-me-to-a-long-random-string";

// ---- tiny PNG generator for placeholder product images --------------------
function png(r, g, b, size = 64) {
  const row = Buffer.alloc(1 + size * 3);
  for (let x = 0; x < size; x++) row.set([r, g, b], 1 + x * 3);
  const raw = Buffer.concat(Array.from({ length: size }, () => row));
  const chunk = (type, data) => {
    const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
    const td = Buffer.concat([Buffer.from(type), data]);
    const crc = Buffer.alloc(4); crc.writeUInt32BE(zlib.crc32(td));
    return Buffer.concat([len, td, crc]);
  };
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0); ihdr.writeUInt32BE(size, 4); ihdr.set([8, 2, 0, 0, 0], 8);
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", ihdr), chunk("IDAT", zlib.deflateSync(raw)), chunk("IEND", Buffer.alloc(0))]);
}
const COLORS = [[31, 58, 95], [194, 65, 12], [21, 128, 61], [124, 58, 237], [180, 83, 9], [14, 116, 144], [190, 18, 60]];
const img = (n) => ({ id: n, src: `${BASE}/img/${n}.png`, thumbnail: `${BASE}/img/${n}.png`, srcset: "", sizes: "", name: `img${n}`, alt: "" });

// ---- catalog -------------------------------------------------------------
const currency = { currency_code: "INR", currency_symbol: "₹", currency_minor_unit: 2, currency_decimal_separator: ".", currency_thousand_separator: ",", currency_prefix: "₹", currency_suffix: "" };
const categories = [
  { id: 10, name: "Clothing", slug: "clothing", description: "Everyday basics.", parent: 0, count: 2, image: img(1) },
  { id: 11, name: "Accessories", slug: "accessories", description: "", parent: 0, count: 2, image: img(2) },
  { id: 12, name: "Home", slug: "home", description: "", parent: 0, count: 2, image: img(3) },
];
let nextDate = Date.parse("2026-12-01");
const mk = (id, name, price, opts = {}) => ({
  id, name, slug: name.toLowerCase().replace(/[^a-z0-9]+/g, "-"), type: opts.type || "simple", sku: `SKU-${id}`,
  short_description: `<p>${opts.desc || "A great product."}</p>`, description: `<p>${opts.desc || "A great product."}</p><p>Full description.</p>`,
  on_sale: !!opts.sale, regular: price, sale: opts.sale, stock: opts.stock ?? 20, cat: opts.cat, date: nextDate += 86400000,
  attributes: opts.attributes || [], variations: opts.variations || [], images: [img(id % 7), img((id + 3) % 7)], sales: opts.sales || 0,
});
const products = [
  mk(101, "Canvas Tote Bag", 2400, { cat: 11, desc: "Sturdy everyday tote.", sales: 30 }),
  mk(102, "Leather Wallet", 4900, { cat: 11, sale: 3900, stock: 15, sales: 12 }),
  mk(103, "Ceramic Mug", 1800, { cat: 12, stock: 60, sales: 50 }),
  mk(104, "Linen Cushion Cover", 3200, { cat: 12, stock: 3 }),
  mk(105, "Wool Beanie", 2800, { cat: 10, stock: 0 }),
  mk(106, "Organic Cotton T-Shirt", 2900, {
    cat: 10, type: "variable", sales: 40,
    attributes: [{ id: 1, name: "Size", taxonomy: "pa_size", has_variations: true, terms: ["S", "M", "L", "XL"].map((s, i) => ({ id: 20 + i, name: s, slug: s.toLowerCase() })) }],
    variations: ["s", "m", "l", "xl"].map((s, i) => ({ id: 1060 + i, attributes: [{ name: "Size", value: s }] })),
  }),
];
const variationParent = new Map(products.flatMap((p) => p.variations.map((v) => [v.id, p])));

function toStoreProduct(p) {
  const price = p.sale ?? p.regular;
  return {
    id: p.id, name: p.name, slug: p.slug, type: p.type, sku: p.sku, short_description: p.short_description, description: p.description,
    on_sale: p.on_sale, average_rating: "0", review_count: 0, images: p.images,
    prices: { ...currency, price: String(price), regular_price: String(p.regular), sale_price: String(price), price_range: p.type === "variable" ? { min_amount: String(price), max_amount: String(price) } : null },
    categories: categories.filter((c) => c.id === p.cat).map(({ id, name, slug }) => ({ id, name, slug })),
    attributes: p.attributes, variations: p.variations, has_options: p.type === "variable",
    is_purchasable: true, is_in_stock: p.stock > 0, is_on_backorder: false,
    low_stock_remaining: p.stock > 0 && p.stock <= 5 ? p.stock : null,
    stock_availability: { text: p.stock > 0 ? `${p.stock} in stock` : "Out of stock", class: p.stock > 0 ? "in-stock" : "out-of-stock" },
    add_to_cart: { minimum: 1, maximum: p.stock > 0 ? p.stock : 1, multiple_of: 1 },
  };
}

// ---- state ---------------------------------------------------------------
const carts = new Map(); // token -> cart state
const orders = [];
const rzpOrders = new Map();
const rzpPayments = new Map();
const customers = [{ id: 2, email: "jane@example.com", username: "jane@example.com", first_name: "Jane", last_name: "Doe", password: "password123", billing: emptyAddr(true), shipping: emptyAddr() }];
function emptyAddr(withEmail) { const a = { first_name: "", last_name: "", company: "", address_1: "", address_2: "", city: "", state: "", postcode: "", country: "", phone: "" }; return withEmail ? { ...a, email: "" } : a; }
function newCart() { return { items: [], coupons: [], billing: emptyAddr(true), shipping: emptyAddr(), rate: "flat_rate:1" }; }

function cartResponse(c) {
  const items = c.items.map((i) => {
    const p = i.product;
    const unit = p.sale ?? p.regular;
    return { key: i.key, id: i.id, quantity: i.quantity, name: p.name, sku: p.sku, permalink: "", images: p.images,
      variation: i.variation, quantity_limits: { minimum: 1, maximum: p.stock, multiple_of: 1 },
      prices: { ...currency, price: String(unit), regular_price: String(p.regular), sale_price: String(unit), price_range: null },
      totals: { ...currency, line_subtotal: String(unit * i.quantity), line_total: String(unit * i.quantity) } };
  });
  const subtotal = items.reduce((s, i) => s + Number(i.totals.line_subtotal), 0);
  const discount = c.coupons.includes("save10") ? Math.round(subtotal * 0.1) : 0;
  const hasAddress = !!c.shipping.country || !!c.billing.country;
  const rates = [{ rate_id: "flat_rate:1", name: "Flat rate", price: "500" }, { rate_id: "local_pickup:2", name: "Local pickup", price: "0" }];
  const shipping = hasAddress && items.length ? Number(rates.find((r) => r.rate_id === c.rate)?.price ?? 500) : null;
  return {
    items, items_count: c.items.reduce((s, i) => s + i.quantity, 0), needs_shipping: items.length > 0,
    coupons: c.coupons.map((code) => ({ code, totals: { ...currency, total_discount: String(discount) } })),
    shipping_rates: hasAddress && items.length ? [{ package_id: 0, name: "Shipment 1", shipping_rates: rates.map((r) => ({ ...r, currency_minor_unit: 2, selected: r.rate_id === c.rate })) }] : [],
    billing_address: c.billing, shipping_address: c.shipping,
    totals: { ...currency, total_items: String(subtotal), total_discount: String(discount), total_shipping: shipping == null ? null : String(shipping), total_tax: "0", total_price: String(subtotal - discount + (shipping ?? 0)) },
    errors: [],
  };
}

// ---- http helpers ----------------------------------------------------------
const send = (res, status, body, headers = {}) => { res.writeHead(status, { "Content-Type": "application/json", ...headers }); res.end(JSON.stringify(body)); };
const err = (res, status, code, message) => send(res, status, { code, message, data: { status } });
const readBody = (req) => new Promise((ok) => { let d = ""; req.on("data", (c) => (d += c)); req.on("end", () => { try { ok(d ? JSON.parse(d) : {}); } catch { ok({}); } }); });
const restOrder = (o) => o;

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, BASE);
  const p = url.pathname;
  const q = url.searchParams;
  const body = ["POST", "PUT"].includes(req.method) ? await readBody(req) : {};
  console.log(req.method, p + (url.search || ""));

  // ---- Mock Razorpay (API under /rzp/v1, checkout.js under /rzp/checkout.js) ----
  if (p.startsWith("/rzp/")) {
    const RZP_SECRET = process.env.RAZORPAY_KEY_SECRET || "rzp_test_secret";
    if (p === "/rzp/checkout.js") {
      res.writeHead(200, { "Content-Type": "application/javascript" });
      return res.end(`window.Razorpay = function (opts) {
  const cbs = {};
  this.on = (ev, cb) => { cbs[ev] = cb; };
  this.open = () => {
    const box = document.createElement("div");
    box.id = "mock-razorpay";
    box.style = "position:fixed;inset:0;background:rgba(0,0,0,.5);display:flex;align-items:center;justify-content:center;z-index:9999";
    box.innerHTML = '<div style="background:#fff;padding:24px;border-radius:8px;font:14px sans-serif">' +
      '<p>Mock Razorpay · ' + opts.name + ' · ' + (opts.amount/100).toFixed(2) + ' ' + opts.currency + '</p>' +
      '<button id="rzp-success">Pay (success)</button> <button id="rzp-fail">Fail payment</button> <button id="rzp-close">Close</button></div>';
    document.body.appendChild(box);
    const done = () => box.remove();
    box.querySelector("#rzp-success").onclick = async () => {
      const r = await fetch("${BASE}/rzp/mock-pay?order_id=" + opts.order_id).then((r) => r.json());
      done(); opts.handler(r);
    };
    box.querySelector("#rzp-fail").onclick = () => { cbs["payment.failed"] && cbs["payment.failed"]({ error: { description: "Payment declined by bank (mock)" } }); };
    box.querySelector("#rzp-close").onclick = () => { done(); opts.modal && opts.modal.ondismiss && opts.modal.ondismiss(); };
  };
};`);
    }
    res.setHeader("Access-Control-Allow-Origin", "*");
    if (p === "/rzp/mock-pay") {
      const order = rzpOrders.get(q.get("order_id"));
      if (!order) return send(res, 404, { error: { description: "order not found" } });
      const payId = "pay_" + crypto.randomBytes(7).toString("hex");
      rzpPayments.set(payId, { id: payId, order_id: order.id, amount: order.amount, currency: order.currency, status: "authorized" });
      const sig = crypto.createHmac("sha256", RZP_SECRET).update(order.id + "|" + payId).digest("hex");
      return send(res, 200, { razorpay_order_id: order.id, razorpay_payment_id: payId, razorpay_signature: sig });
    }
    const authHeader = req.headers.authorization || "";
    if (!authHeader.startsWith("Basic ")) return send(res, 401, { error: { description: "Authentication failed" } });
    if (p === "/rzp/v1/orders" && req.method === "POST") {
      const id = "order_" + crypto.randomBytes(7).toString("hex");
      const o = { id, amount: body.amount, currency: body.currency, receipt: body.receipt, notes: body.notes, status: "created" };
      rzpOrders.set(id, o);
      return send(res, 200, o);
    }
    let m;
    if ((m = p.match(/^\/rzp\/v1\/payments\/([^/]+)$/))) {
      const pay = rzpPayments.get(m[1]);
      return pay ? send(res, 200, pay) : send(res, 400, { error: { description: "The id provided does not exist" } });
    }
    if ((m = p.match(/^\/rzp\/v1\/payments\/([^/]+)\/capture$/)) && req.method === "POST") {
      const pay = rzpPayments.get(m[1]);
      if (!pay) return send(res, 400, { error: { description: "The id provided does not exist" } });
      if (body.amount !== pay.amount) return send(res, 400, { error: { description: "Capture amount must be equal to the amount authorized" } });
      pay.status = "captured";
      return send(res, 200, pay);
    }
    return send(res, 404, { error: { description: "not found" } });
  }

  if (p.startsWith("/img/")) {
    const n = Number(p.match(/\d+/)?.[0] ?? 0) % COLORS.length;
    res.writeHead(200, { "Content-Type": "image/png", "Cache-Control": "public, max-age=3600" });
    return res.end(png(...COLORS[n]));
  }

  // ---- Store API: catalog ----
  if (p === "/wp-json/wc/store/v1/products/categories") return send(res, 200, categories);
  if (p === "/wp-json/wc/store/v1/products") {
    let list = [...products];
    if (q.get("slug")) list = list.filter((x) => x.slug === q.get("slug"));
    if (q.get("category")) list = list.filter((x) => String(x.cat) === q.get("category"));
    if (q.get("search")) list = list.filter((x) => x.name.toLowerCase().includes(q.get("search").toLowerCase()));
    if (q.get("on_sale") === "true") list = list.filter((x) => x.on_sale);
    const dir = q.get("order") === "asc" ? 1 : -1;
    const key = { price: (x) => x.sale ?? x.regular, title: (x) => x.name, popularity: (x) => x.sales, rating: () => 0, date: (x) => x.date }[q.get("orderby") || "date"] ?? ((x) => x.date);
    list.sort((a, b) => (key(a) > key(b) ? dir : key(a) < key(b) ? -dir : 0));
    const per = Number(q.get("per_page") || 10), page = Number(q.get("page") || 1);
    return send(res, 200, list.slice((page - 1) * per, page * per).map(toStoreProduct), { "X-WP-Total": String(list.length), "X-WP-TotalPages": String(Math.max(1, Math.ceil(list.length / per))) });
  }

  // ---- Store API: cart & checkout ----
  if (p.startsWith("/wp-json/wc/store/v1/cart") || p === "/wp-json/wc/store/v1/checkout") {
    let token = req.headers["cart-token"];
    if (token && !carts.has(token)) return err(res, 403, "woocommerce_rest_cart_token_invalid", "Cart token is invalid or expired.");
    if (req.method !== "GET" && !token) return err(res, 401, "woocommerce_rest_missing_nonce", "Missing the Nonce header. This endpoint requires a valid nonce.");
    if (!token) { token = crypto.randomUUID(); carts.set(token, newCart()); }
    const c = carts.get(token);
    const H = { "Cart-Token": token };
    const action = p.replace("/wp-json/wc/store/v1/cart", "").replace("/wp-json/wc/store/v1", "");

    if (action === "" && req.method === "GET") return send(res, 200, cartResponse(c), H);
    if (action === "/add-item") {
      const parent = variationParent.get(body.id);
      const product = parent || products.find((x) => x.id === body.id);
      if (!product) return err(res, 400, "woocommerce_rest_cart_invalid_product", "This product cannot be added to the cart.");
      if (product.type === "variable" && !parent) return err(res, 400, "woocommerce_rest_invalid_variation_data", "Please choose product options.");
      if (product.stock < 1) return err(res, 400, "woocommerce_rest_product_out_of_stock", `You cannot add &quot;${product.name}&quot; to the cart because the product is out of stock.`);
      const existing = c.items.find((i) => i.id === body.id);
      const qty = (existing?.quantity ?? 0) + Number(body.quantity || 1);
      if (qty > product.stock) return err(res, 400, "woocommerce_rest_product_partially_out_of_stock", `You cannot add that amount of &quot;${product.name}&quot; to the cart because there is not enough stock (${product.stock} remaining).`);
      if (existing) existing.quantity = qty;
      else c.items.push({ key: crypto.randomBytes(16).toString("hex"), id: body.id, quantity: qty, product, variation: (body.variation || []).map((v) => ({ attribute: v.attribute.replace(/^pa_/, "").replace(/^\w/, (m) => m.toUpperCase()), value: v.value.toUpperCase() })) });
      return send(res, 201, cartResponse(c), H);
    }
    if (action === "/update-item") {
      const it = c.items.find((i) => i.key === body.key);
      if (!it) return err(res, 409, "woocommerce_rest_cart_invalid_key", "Cart item no longer exists or is invalid.");
      if (body.quantity > it.product.stock) return err(res, 400, "woocommerce_rest_product_partially_out_of_stock", `Not enough stock (${it.product.stock} remaining).`);
      it.quantity = body.quantity;
      return send(res, 200, cartResponse(c), H);
    }
    if (action === "/remove-item") { c.items = c.items.filter((i) => i.key !== body.key); return send(res, 200, cartResponse(c), H); }
    if (action === "/apply-coupon") {
      const code = String(body.code).toLowerCase();
      if (code !== "save10") return err(res, 400, "woocommerce_rest_cart_coupon_error", `Coupon &quot;${body.code}&quot; does not exist!`);
      if (!c.coupons.includes(code)) c.coupons.push(code);
      return send(res, 200, cartResponse(c), H);
    }
    if (action === "/remove-coupon") { c.coupons = c.coupons.filter((x) => x !== String(body.code).toLowerCase()); return send(res, 200, cartResponse(c), H); }
    if (action === "/update-customer") { Object.assign(c.billing, body.billing_address || {}); Object.assign(c.shipping, body.shipping_address || {}); return send(res, 200, cartResponse(c), H); }
    if (action === "/select-shipping-rate") { c.rate = body.rate_id; return send(res, 200, cartResponse(c), H); }
    if (action === "/checkout" && req.method === "POST") {
      if (!c.items.length) return err(res, 400, "woocommerce_rest_cart_empty", "Cannot create order from empty cart.");
      if (!["cod", "headless_razorpay"].includes(body.payment_method)) return err(res, 400, "woocommerce_rest_checkout_invalid_payment_method", "Invalid payment method.");
      const online = body.payment_method === "headless_razorpay";
      const summary = cartResponse(c);
      const id = 1000 + orders.length + 1;
      const order = {
        id, number: String(id), order_key: `wc_order_${crypto.randomBytes(6).toString("hex")}`, status: online ? "pending" : "processing", currency: "INR", currency_symbol: "&#8377;",
        date_created: new Date().toISOString(), customer_id: 0, payment_method: body.payment_method, transaction_id: "", meta_data: [],
        payment_method_title: online ? "Pay online (UPI, cards, netbanking)" : "Cash on delivery",
        total: (Number(summary.totals.total_price) / 100).toFixed(2), shipping_total: (Number(summary.totals.total_shipping ?? 0) / 100).toFixed(2),
        discount_total: (Number(summary.totals.total_discount) / 100).toFixed(2), total_tax: "0.00",
        billing: body.billing_address, shipping: body.shipping_address, customer_note: body.customer_note,
        line_items: summary.items.map((i, n) => ({ id: n + 1, name: i.name, product_id: i.id, variation_id: 0, quantity: i.quantity, total: (Number(i.totals.line_total) / 100).toFixed(2), sku: i.sku })),
      };
      for (const i of c.items) i.product.stock -= i.quantity;
      orders.push(order);
      carts.set(token, newCart());
      return send(res, 200, { order_id: id, status: order.status, order_key: order.order_key, payment_result: { payment_status: "success", redirect_url: "" } }, H);
    }
    return err(res, 404, "rest_no_route", "No route was found matching the URL and request method.");
  }

  // ---- REST API v3 (requires oauth_* query params or Basic auth) ----
  if (p.startsWith("/wp-json/wc/v3/")) {
    if (!q.get("oauth_signature") && !req.headers.authorization) return err(res, 401, "woocommerce_rest_cannot_view", "Sorry, you cannot list resources.");
    const r = p.replace("/wp-json/wc/v3", "");
    let m;
    if (r === "/orders" && req.method === "GET") return send(res, 200, orders.filter((o) => String(o.customer_id) === q.get("customer")).reverse().map(restOrder));
    if ((m = r.match(/^\/orders\/(\d+)$/))) {
      const o = orders.find((x) => x.id === Number(m[1]));
      if (!o) return err(res, 404, "woocommerce_rest_shop_order_invalid_id", "Invalid ID.");
      if (req.method === "PUT") {
        const { meta_data, set_paid, ...rest } = body;
        Object.assign(o, rest);
        for (const m of meta_data || []) {
          const existing = o.meta_data.find((x) => x.key === m.key);
          if (existing) existing.value = m.value; else o.meta_data.push({ id: o.meta_data.length + 1, ...m });
        }
        if (set_paid) { o.status = "processing"; o.date_paid = new Date().toISOString(); }
      }
      return send(res, 200, restOrder(o));
    }
    if (r === "/customers" && req.method === "POST") {
      if (customers.some((c) => c.email === body.email)) return err(res, 400, "registration-error-email-exists", "An account is already registered with your email address.");
      const c = { id: 100 + customers.length, email: body.email, username: body.username, first_name: body.first_name, last_name: body.last_name, password: body.password, billing: { ...emptyAddr(true), email: body.email }, shipping: emptyAddr() };
      customers.push(c);
      const { password, ...pub } = c; return send(res, 201, pub);
    }
    if ((m = r.match(/^\/customers\/(\d+)$/))) {
      const c = customers.find((x) => x.id === Number(m[1]));
      if (!c) return err(res, 404, "woocommerce_rest_invalid_id", "Invalid resource ID.");
      if (req.method === "PUT") { for (const k of ["first_name", "last_name"]) if (body[k] != null) c[k] = body[k]; if (body.billing) Object.assign(c.billing, body.billing); if (body.shipping) Object.assign(c.shipping, body.shipping); }
      const { password, ...pub } = c; return send(res, 200, pub);
    }
  }

  // ---- headless login (mu-plugin) ----
  if (p === "/wp-json/headless/v1/login" && req.method === "POST") {
    if (req.headers["x-headless-secret"] !== SECRET) return err(res, 403, "forbidden", "Invalid headless secret.");
    const c = customers.find((x) => (x.email === body.login || x.username === body.login) && x.password === body.password);
    if (!c) return err(res, 401, "invalid_credentials", "Incorrect login or password.");
    return send(res, 200, { id: c.id, email: c.email, first_name: c.first_name, last_name: c.last_name, roles: ["customer"] });
  }

  err(res, 404, "rest_no_route", "No route was found matching the URL and request method.");
});

server.listen(PORT, () => console.log(`Mock WooCommerce on ${BASE}  (customer: jane@example.com / password123, coupon: SAVE10)`));
