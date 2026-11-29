#!/usr/bin/env bash
# The browser check: builds the app, starts the server on the stock database and runs
# web/scripts/ui-check.cjs against it. Never part of PR CI. Usage: tools/ui-check.sh [out-dir]
# UI_CHECK_SKIP_BUILD=1 skips the web build; UI_CHECK_INSTALL=1 installs Playwright and Chromium.
set -euo pipefail

# Exact versions, kept out of web/package.json so PR CI's `npm ci` and the lockfile stay as they are.
PLAYWRIGHT_VERSION="1.65.1"
AXE_VERSION="4.14.1"

# A relative out-dir is the caller's, so it is resolved before the script moves to the repository root.
OUT="${1:-}"
case "$OUT" in "" | /*) ;; *) OUT="$PWD/$OUT" ;; esac

cd "$(dirname "${BASH_SOURCE[0]}")/.."
ROOT="$PWD"
OUT="${OUT:-$ROOT/web/scripts/screenshots/ui-check}"
PORT=8371

# Only the web build can be skipped (its `npm ci` removes an installed Playwright); the server build is
# quick when nothing changed and keeps the binary from being older than the source.
if [ "${UI_CHECK_SKIP_BUILD:-0}" != "1" ]; then
  (cd web && npm ci && npm run build)
fi
cargo build --locked -p touchstone

# After the build: `npm ci` empties node_modules and would remove a Playwright installed before it.
if [ "${UI_CHECK_INSTALL:-0}" = "1" ]; then
  (cd web && npm install --no-save "playwright@$PLAYWRIGHT_VERSION" "@axe-core/playwright@$AXE_VERSION" \
    && npx playwright install --with-deps chromium)
fi

DB="$(tools/mdb-fetch.sh)"
TMP="$(mktemp -d)"
SERVER_PID=""
cleanup() {
  [ -n "$SERVER_PID" ] && kill "$SERVER_PID" 2>/dev/null || true
  rm -rf "$TMP"
}
trap cleanup EXIT

cat >"$TMP/touchstone.toml" <<EOF
bind = "127.0.0.1:$PORT"
data_dir = "$TMP/data"

[source]
kind = "mdb"
path = "$DB"
EOF

# A server already on the port would answer the health check for ours, and the run would seed and test it.
if curl -fsS "http://127.0.0.1:$PORT/api/health" >/dev/null 2>&1; then
  echo "port $PORT already has a server; stop it, or run web/scripts/ui-check.cjs --base against it" >&2
  exit 2
fi

# From the repository root: without the embedded UI the server serves web/build from the working directory.
target/debug/touchstone serve --config "$TMP/touchstone.toml" >"$TMP/server.log" 2>&1 &
SERVER_PID=$!

for _ in $(seq 1 60); do
  if curl -fsS "http://127.0.0.1:$PORT/api/health" >/dev/null 2>&1; then break; fi
  if ! kill -0 "$SERVER_PID" 2>/dev/null; then cat "$TMP/server.log" >&2; echo "server exited" >&2; exit 2; fi
  sleep 1
done
curl -fsS "http://127.0.0.1:$PORT/api/health" >/dev/null || { cat "$TMP/server.log" >&2; echo "server did not answer in 60 s" >&2; exit 2; }

set +e
node web/scripts/ui-check.cjs --base "http://127.0.0.1:$PORT" --out "$OUT"
code=$?
set -e
exit "$code"
