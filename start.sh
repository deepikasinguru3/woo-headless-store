#!/usr/bin/env bash
# One command to run the whole store locally.
#
#   ./start.sh
#
# macOS / Linux: run in Terminal.  Windows: run in Git Bash (comes with Git for Windows).
# First run takes 5-10 minutes (downloads WordPress, MySQL, WooCommerce, npm packages).
# Later runs take a few seconds.
set -euo pipefail
# Git Bash on Windows rewrites arguments that start with "/" into Windows paths; turn that off.
export MSYS_NO_PATHCONV=1
cd "$(dirname "$0")"
ROOT="$(pwd)"

red()   { printf "\033[31m%s\033[0m\n" "$*"; }
green() { printf "\033[32m%s\033[0m\n" "$*"; }
step()  { printf "\n\033[1m▶ %s\033[0m\n" "$*"; }
fail()  { red "✖ $*"; exit 1; }

# ---------------------------------------------------------------- checks
step "Checking your computer"
command -v docker >/dev/null 2>&1 || fail "Docker is not installed. Install Docker Desktop from https://www.docker.com/products/docker-desktop/ then run ./start.sh again."
docker info >/dev/null 2>&1 || fail "Docker is installed but not running. Open Docker Desktop, wait until it says 'Running', then run ./start.sh again."
docker compose version >/dev/null 2>&1 || fail "Your Docker is too old (no 'docker compose'). Update Docker Desktop."
command -v node >/dev/null 2>&1 || fail "Node.js is not installed. Install the LTS version from https://nodejs.org then run ./start.sh again."
node -e 'const [a,b]=process.versions.node.split(".").map(Number); process.exit(a>20||(a===20&&b>=6)?0:1)' ||
  fail "Node.js $(node -v) is too old. Install the LTS version (22 or newer) from https://nodejs.org"

port_busy() {
  (command -v lsof >/dev/null 2>&1 && lsof -iTCP:"$1" -sTCP:LISTEN >/dev/null 2>&1) ||
  (command -v netstat >/dev/null 2>&1 && netstat -an 2>/dev/null | grep -E "[:.]$1 .*LISTEN" >/dev/null)
}
if port_busy 3000; then
  fail "Port 3000 is already in use. If the store is already running, just open http://localhost:3000. Otherwise close the program using port 3000 and run ./start.sh again."
fi
green "✔ Docker $(docker --version | grep -oE '[0-9]+\.[0-9]+' | head -1), Node $(node -v)"

# ---------------------------------------------------------------- secrets (generated once)
step "Preparing configuration"
rand() { node -e 'console.log(require("crypto").randomBytes(24).toString("base64url"))'; }
if [ ! -f wordpress/.env ]; then
  cat > wordpress/.env <<EOF
HEADLESS_SECRET=$(rand)
WOO_WEBHOOK_SECRET=$(rand)
HEADLESS_FRONTEND_URL=http://localhost:3000
EOF
  green "✔ Created wordpress/.env with new secrets"
else
  green "✔ Using existing wordpress/.env"
fi
set -a; . wordpress/.env; set +a

# ---------------------------------------------------------------- WordPress
step "Starting WordPress + WooCommerce (first time downloads ~500 MB)"
(cd wordpress && docker compose up -d) || fail "Docker could not start WordPress. If it mentions port 8080, close the program using that port."

printf "Waiting for WordPress to respond"
for i in $(seq 1 90); do
  code=$(curl -s -o /dev/null -w '%{http_code}' http://localhost:8080/ || true)
  case "$code" in 200|301|302|500) break ;; esac
  printf "."; sleep 2
  [ "$i" = 90 ] && { echo; fail "WordPress did not start. Run: cd wordpress && docker compose logs wordpress"; }
done
echo

step "Installing WooCommerce, sample data and API keys"
(cd wordpress && WOO_WEBHOOK_SECRET="$WOO_WEBHOOK_SECRET" ENV_FILE="$ROOT/storefront/.env.local" \
  HEADLESS_SECRET="$HEADLESS_SECRET" ./setup.sh) || fail "Setup failed. Copy the error above and send it to Claude."

# ---------------------------------------------------------------- storefront
step "Installing storefront packages"
cd "$ROOT/storefront"
if [ ! -d node_modules ]; then npm install --no-audit --no-fund; else green "✔ Already installed"; fi

step "Checking the connection to WooCommerce"
node --env-file=.env.local -e '
  const u = process.env.WORDPRESS_URL;
  fetch(u + "/wp-json/wc/store/v1/products?per_page=1").then(async r => {
    if (!r.ok) throw new Error("Store API returned " + r.status);
    const p = await r.json();
    console.log("✔ Store API OK (" + r.headers.get("x-wp-total") + " products)");
    const h = await fetch(u + "/wp-json/headless/v1/login", { method: "POST", headers: { "Content-Type": "application/json", "X-Headless-Secret": process.env.HEADLESS_SECRET }, body: JSON.stringify({ login: "nobody@example.com", password: "x" }) });
    if (h.status !== 401) throw new Error("Login bridge returned " + h.status + " (expected 401). Is mu-plugins/headless-store.php loaded and HEADLESS_SECRET the same in both places?");
    console.log("✔ Login bridge OK");
  }).catch(e => { console.error("✖ " + e.message); process.exit(1); });
' || fail "The storefront cannot talk to WooCommerce. Copy the error above and send it to Claude."

green "
✅ Everything is ready.

   Customer website:  http://localhost:3000
   Admin portal:      http://localhost:8080/wp-admin   (admin / admin123)
   Demo coupon:       SAVE10

   Starting the website now. Keep this window open; press Ctrl+C to stop it.
   To start again later, just run ./start.sh
"
exec npm run dev
