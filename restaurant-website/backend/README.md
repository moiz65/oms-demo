# Ordering Website — Backend (SSR)

SSR server source used by TanStack Start / Vite in `../frontend`:

- `server.ts` — server fetch handler
- `libs/` — error capture and error pages

It does **not** run standalone. Dependencies live in `../frontend/node_modules`.

The order REST API (MySQL / Express) is **`restaurant-admin/backend`**. Connect via `restaurant-website/.env` (`VITE_API_URL`, `VITE_API_KEY`).

See [`../HOSTING.md`](../HOSTING.md).
