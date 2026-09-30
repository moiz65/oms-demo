#!/usr/bin/env bash
# Start restaurant-admin API + admin UI + restaurant-website with one command.
# Usage: ./start.sh

set -uo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$ROOT"

PIDS=()

cleanup() {
  trap - INT TERM EXIT
  echo ""
  echo "Stopping all services..."
  for pid in "${PIDS[@]:-}"; do
    if kill -0 "$pid" 2>/dev/null; then
      kill -- "-$pid" 2>/dev/null || kill "$pid" 2>/dev/null || true
    fi
  done
  wait 2>/dev/null || true
  echo "All services stopped."
  exit 0
}

trap cleanup INT TERM EXIT

need_dir() {
  if [[ ! -d "$1" ]]; then
    echo "Missing folder: $1"
    exit 1
  fi
}

need_file() {
  if [[ ! -f "$1" ]]; then
    echo "Missing env file: $1"
    echo "Copy the matching .env.example to .env and fill values."
    exit 1
  fi
}

need_dir "restaurant-admin/backend"
need_dir "restaurant-admin/frontend"
need_dir "restaurant-website/frontend"
need_file "restaurant-admin/.env"
need_file "restaurant-website/.env"

ensure_deps() {
  if [[ ! -d "$1/node_modules" ]]; then
    echo "Installing dependencies in $1 ..."
    (cd "$1" && npm install)
  fi
}

ensure_deps "restaurant-admin/backend"
ensure_deps "restaurant-admin/frontend"
ensure_deps "restaurant-website/frontend"

echo "========================================"
echo "  Restaurant project — starting all"
echo "========================================"
echo "  Admin API          → http://localhost:5000"
echo "  Admin Frontend     → http://localhost:5173"
echo "  Ordering Website   → http://localhost:8080"
echo "  Env: restaurant-admin/.env + restaurant-website/.env"
echo "========================================"
echo "Press Ctrl+C to stop everything."
echo ""

setsid bash -c "cd \"$ROOT/restaurant-admin/backend\" && npm run dev" \
  > >(sed -u 's/^/[admin-api] /') 2>&1 &
PIDS+=($!)

setsid bash -c "cd \"$ROOT/restaurant-admin/frontend\" && npm run dev -- --host 0.0.0.0 --port 5173" \
  > >(sed -u 's/^/[admin-ui] /') 2>&1 &
PIDS+=($!)

setsid bash -c "cd \"$ROOT/restaurant-website/frontend\" && npm run dev -- --host 0.0.0.0 --port 8080" \
  > >(sed -u 's/^/[website] /') 2>&1 &
PIDS+=($!)

wait
