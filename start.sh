#!/usr/bin/env bash
# Start Admin API + Admin Panel + Customer Ordering Website (dev mode).
# Usage: ./start.sh
# Stop:  Ctrl+C

set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
BACKEND="$ROOT/Backend"
ADMIN_FRONTEND="$ROOT/Frontend"
ORDERING="$ROOT/Resturant_ordering_management"
ORDERING_FRONTEND="$ORDERING/Frontend"

BACKEND_PID=""
ADMIN_PID=""
ORDERING_PID=""
PIDS=()

cleanup() {
  echo ""
  echo "Stopping services..."
  for pid in "${PIDS[@]:-}"; do
    if [[ -n "$pid" ]] && kill -0 "$pid" 2>/dev/null; then
      kill "$pid" 2>/dev/null || true
      # kill npm child process group if possible
      pkill -P "$pid" 2>/dev/null || true
    fi
  done
  wait 2>/dev/null || true
  echo "Stopped."
  exit 0
}

trap cleanup INT TERM

need_dir() {
  if [[ ! -d "$1" ]]; then
    echo "Missing directory: $1"
    exit 1
  fi
}

need_dir "$BACKEND"
need_dir "$ADMIN_FRONTEND"
need_dir "$ORDERING"
need_dir "$ORDERING_FRONTEND"

# Start MySQL (XAMPP) if available and not running
ensure_mysql() {
  if command -v mysqladmin >/dev/null 2>&1 && mysqladmin ping -h 127.0.0.1 -uroot --silent 2>/dev/null; then
    echo "MySQL: already running"
    return 0
  fi
  if [[ -x /opt/lampp/lampp ]]; then
    if /opt/lampp/lampp status 2>/dev/null | grep -qi "MySQL is running"; then
      echo "MySQL (XAMPP): already running"
      return 0
    fi
    echo "Starting MySQL via XAMPP..."
    if sudo -n /opt/lampp/lampp startmysql 2>/dev/null; then
      sleep 2
      echo "MySQL (XAMPP): started"
      return 0
    fi
    echo "Could not start MySQL automatically (sudo required)."
    echo "  Run: sudo /opt/lampp/lampp startmysql"
    echo "  Then re-run ./start.sh"
  else
    echo "Warning: MySQL does not appear to be running on 127.0.0.1:3306"
  fi
}

ensure_mysql

if [[ ! -d "$BACKEND/node_modules" ]]; then
  echo "Installing Admin Backend dependencies..."
  (cd "$BACKEND" && npm install)
fi

if [[ ! -d "$ADMIN_FRONTEND/node_modules" ]]; then
  echo "Installing Admin Frontend dependencies..."
  (cd "$ADMIN_FRONTEND" && npm install)
fi

if [[ ! -d "$ORDERING_FRONTEND/node_modules" ]]; then
  echo "Installing Ordering Website dependencies..."
  (cd "$ORDERING" && npm run install:all)
fi

if [[ ! -f "$BACKEND/.env" ]]; then
  if [[ -f "$BACKEND/.env.example" ]]; then
    echo "Creating Backend/.env from .env.example"
    cp "$BACKEND/.env.example" "$BACKEND/.env"
  else
    echo "Warning: Backend/.env not found"
  fi
fi

if [[ ! -f "$ORDERING_FRONTEND/.env" ]]; then
  if [[ -f "$ORDERING_FRONTEND/.env.example" ]]; then
    echo "Creating Ordering Frontend/.env from .env.example"
    cp "$ORDERING_FRONTEND/.env.example" "$ORDERING_FRONTEND/.env"
  fi
fi

echo "========================================"
echo "  Restaurant — starting all apps"
echo "  API (shared):     http://localhost:5000"
echo "  Admin panel:      http://localhost:5173"
echo "  Ordering website: http://localhost:8080"
echo "  Press Ctrl+C to stop all"
echo "========================================"
echo ""

(
  cd "$BACKEND"
  npm run dev
) &
BACKEND_PID=$!
PIDS+=("$BACKEND_PID")

(
  cd "$ADMIN_FRONTEND"
  npm run dev
) &
ADMIN_PID=$!
PIDS+=("$ADMIN_PID")

(
  cd "$ORDERING"
  npm run dev
) &
ORDERING_PID=$!
PIDS+=("$ORDERING_PID")

# If any process exits, stop the others
wait -n "${PIDS[@]}" 2>/dev/null || wait
echo "A process exited unexpectedly."
cleanup
