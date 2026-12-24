#!/usr/bin/env bash
# One-time setup for the local WooCommerce backend.
# Run after `docker compose up -d`. Safe to re-run: finished steps are skipped.
set -euo pipefail
# Git Bash on Windows rewrites arguments that start with "/" into Windows paths; turn that off.
export MSYS_NO_PATHCONV=1
cd "$(dirname "$0")"

SITE_URL="${SITE_URL:-http://localhost:8080}"
ADMIN_USER="${ADMIN_USER:-admin}"
ADMIN_PASS="${ADMIN_PASS:-admin123}"
ADMIN_EMAIL="${ADMIN_EMAIL:-admin@example.com}"
STORE_NAME="${STORE_NAME:-My Store}"
WEBHOOK_URL="${WEBHOOK_URL:-http://host.docker.internal:3000/api/revalidate}"
WEBHOOK_SECRET="${WOO_WEBHOOK_SECRET:-change-me-webhook-secret}"

wp() { docker compose run --rm -T cli php -d memory_limit=1024M /usr/local/bin/wp "$@"; }

echo "→ Downloading the WP-CLI tool (first time only)"
docker pull -q wordpress:cli-php8.3 >/dev/null || { echo "✖ Could not download the wordpress:cli-php8.3 image. Check your internet/proxy and Docker Desktop."; exit 1; }

echo "→ Waiting for the database (first start can take 1-2 minutes)…"
for i in $(seq 1 90); do
  if docker compose exec -T db mysqladmin ping -h 127.0.0.1 -uroot -prootpassword --silent >/dev/null 2>&1; then break; fi
  if [ "$i" = 90 ]; then
    echo "✖ The database did not start. Last lines of its log:"
    docker compose logs --tail=30 db
    exit 1
  fi
  sleep 2
done

# Confirm the WP-CLI container starts (shows the real error if it cannot).
for i in $(seq 1 30); do
  out=$(wp core version --extra 2>&1) && break
  if [ "$i" = 30 ]; then echo "✖ WP-CLI could not run:"; echo "$out"; exit 1; fi
  sleep 2
done

if ! wp core is-installed >/dev/null 2>&1; then
  echo "→ Installing WordPress"
  wp core install --url="$SITE_URL" --title="$STORE_NAME" \
    --admin_user="$ADMIN_USER" --admin_password="$ADMIN_PASS" --admin_email="$ADMIN_EMAIL" --skip-email
fi

echo "→ Permalinks (required for /wp-json)"
wp rewrite structure '/%postname%/' --hard >/dev/null

if ! wp plugin is-active woocommerce >/dev/null 2>&1; then
  echo "→ Installing WooCommerce"
  wp plugin install woocommerce --activate
fi

echo "→ Store settings"
wp option update woocommerce_store_address "1 Main Street" >/dev/null
wp option update woocommerce_store_city "Bengaluru" >/dev/null
wp option update woocommerce_store_postcode "560001" >/dev/null
wp option update woocommerce_default_country "IN:KA" >/dev/null
wp option update woocommerce_currency "INR" >/dev/null
wp option update woocommerce_manage_stock "yes" >/dev/null
wp option update woocommerce_enable_guest_checkout "yes" >/dev/null
wp option update woocommerce_enable_coupons "yes" >/dev/null
wp option update woocommerce_onboarding_profile '{"skipped":true}' --format=json >/dev/null
wp wc tool run install_pages --user="$ADMIN_USER" >/dev/null || true

echo "→ Payment: Cash on delivery (placeholder until a real gateway is added)"
wp wc payment_gateway update cod --enabled=true --user="$ADMIN_USER" >/dev/null

echo "→ Payment: Razorpay via the storefront (only offered once Razorpay keys are set in the storefront)"
wp option update woocommerce_headless_razorpay_settings '{"enabled":"yes","title":"Pay online (UPI, cards, netbanking)"}' --format=json >/dev/null
wp option update woocommerce_hold_stock_minutes 30 >/dev/null

echo "→ Shipping: flat rate ₹50 everywhere"
if [ "$(wp wc shipping_zone_method list 0 --user="$ADMIN_USER" --format=count)" = "0" ]; then
  wp wc shipping_zone_method create 0 --method_id=flat_rate --enabled=true \
    --settings='{"title":"Flat rate","cost":"50"}' --user="$ADMIN_USER" >/dev/null
fi

if [ "$(wp wc product list --user="$ADMIN_USER" --format=count)" = "0" ]; then
  echo "→ Sample categories and products"
  cat_id() { wp wc product_cat create --name="$1" --user="$ADMIN_USER" --porcelain; }
  CLOTHING=$(cat_id "Clothing")
  ACCESSORIES=$(cat_id "Accessories")
  HOME=$(cat_id "Home")

  simple() { # name price sale stock category description
    wp wc product create --user="$ADMIN_USER" --porcelain \
      --name="$1" --type=simple --regular_price="$2" ${3:+--sale_price="$3"} \
      --manage_stock=true --stock_quantity="$4" \
      --categories="[{\"id\":$5}]" \
      --short_description="$6" --description="<p>$6</p><p>Edit this product in WooCommerce → Products.</p>" >/dev/null
  }
  simple "Canvas Tote Bag" 799 "" 40 "$ACCESSORIES" "Sturdy everyday tote in natural canvas."
  simple "Leather Wallet" 1499 1199 15 "$ACCESSORIES" "Slim bifold wallet in full-grain leather."
  simple "Ceramic Mug" 499 "" 60 "$HOME" "Stoneware mug, 350 ml, dishwasher safe."
  simple "Linen Cushion Cover" 899 "" 3 "$HOME" "Washed linen cover, 45 × 45 cm."
  simple "Wool Beanie" 999 "" 0 "$CLOTHING" "Soft merino beanie. Currently out of stock."

  echo "→ Variable product (T-shirt with sizes)"
  SIZE_ID=$(wp wc product_attribute create --name="Size" --slug="size" --user="$ADMIN_USER" --porcelain)
  for s in S M L XL; do
    wp wc product_attribute_term create "$SIZE_ID" --name="$s" --user="$ADMIN_USER" >/dev/null
  done
  TEE=$(wp wc product create --user="$ADMIN_USER" --porcelain \
    --name="Organic Cotton T-Shirt" --type=variable \
    --categories="[{\"id\":$CLOTHING}]" \
    --short_description="Classic crew-neck tee in organic cotton." \
    --attributes="[{\"id\":$SIZE_ID,\"variation\":true,\"visible\":true,\"options\":[\"S\",\"M\",\"L\",\"XL\"]}]")
  for s in S M L XL; do
    wp wc product_variation create "$TEE" --user="$ADMIN_USER" \
      --regular_price=899 --manage_stock=true --stock_quantity=10 \
      --attributes="[{\"id\":$SIZE_ID,\"option\":\"$s\"}]" >/dev/null
  done

  echo "→ Coupon SAVE10 (10% off)"
  wp wc shop_coupon create --code=SAVE10 --discount_type=percent --amount=10 --user="$ADMIN_USER" >/dev/null
fi

echo "→ Webhooks → $WEBHOOK_URL (refreshes the storefront cache)"
if [ "$(wp wc webhook list --user="$ADMIN_USER" --format=count)" = "0" ]; then
  for topic in product.created product.updated product.deleted product.restored order.created; do
    wp wc webhook create --name="Storefront revalidate ($topic)" --topic="$topic" \
      --delivery_url="$WEBHOOK_URL" --secret="$WEBHOOK_SECRET" --status=active --user="$ADMIN_USER" >/dev/null
  done
fi

ENV_FILE="${ENV_FILE:-}"
if [ -n "$ENV_FILE" ] && [ -f "$ENV_FILE" ] && grep -q '^WOO_CONSUMER_KEY=ck_' "$ENV_FILE"; then
  echo "→ Storefront settings already exist ($ENV_FILE), keeping them"
  echo
  echo "✅ WooCommerce is ready. Admin portal: $SITE_URL/wp-admin ($ADMIN_USER / $ADMIN_PASS)"
  exit 0
fi

echo "→ REST API key for the storefront"
KEYS=$(wp eval '
  global $wpdb;
  $ck = "ck_" . wc_rand_hash();
  $cs = "cs_" . wc_rand_hash();
  $wpdb->insert( $wpdb->prefix . "woocommerce_api_keys", array(
    "user_id"         => 1,
    "description"     => "Next.js storefront " . gmdate("Y-m-d H:i"),
    "permissions"     => "read_write",
    "consumer_key"    => wc_api_hash( $ck ),
    "consumer_secret" => $cs,
    "truncated_key"   => substr( $ck, -7 ),
  ) );
  echo "WOO_CONSUMER_KEY=$ck\nWOO_CONSUMER_SECRET=$cs\n";
' | tr -d '\r')
echo "$KEYS" | grep -q '^WOO_CONSUMER_KEY=ck_' || { echo "✖ Could not create the REST API key"; exit 1; }

SETTINGS="WORDPRESS_URL=$SITE_URL
$KEYS
HEADLESS_SECRET=${HEADLESS_SECRET:-change-me-to-a-long-random-string}
SESSION_SECRET=$(head -c 32 /dev/urandom | base64 | tr -d '=+/\n')
WOO_WEBHOOK_SECRET=$WEBHOOK_SECRET
WOO_PAYMENT_METHOD=cod
WOO_PAYMENT_METHOD_LABEL=Cash on delivery
NEXT_PUBLIC_STORE_NAME=$STORE_NAME
# Razorpay (optional): add your test keys to offer online payment
RAZORPAY_KEY_ID=
RAZORPAY_KEY_SECRET=
RAZORPAY_WEBHOOK_SECRET="

if [ -n "$ENV_FILE" ]; then
  printf '%s\n' "$SETTINGS" > "$ENV_FILE"
  echo "→ Wrote storefront settings to $ENV_FILE"
  echo
  echo "✅ WooCommerce is ready. Admin portal: $SITE_URL/wp-admin ($ADMIN_USER / $ADMIN_PASS)"
else
  printf '\n✅ WooCommerce is ready.\n\n  Admin portal:  %s/wp-admin   (%s / %s)\n\nPut these lines in storefront/.env.local:\n\n%s\n' "$SITE_URL" "$ADMIN_USER" "$ADMIN_PASS" "$SETTINGS"
fi
