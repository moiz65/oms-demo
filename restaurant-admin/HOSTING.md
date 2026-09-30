# Restaurant Admin — Hosting Guide

Admin portal: **frontend** (React SPA) + **backend** (Express + MySQL).

## One env file

All configuration lives in **`restaurant-admin/.env`** (never commit this file).

```bash
cp .env.example .env
```

| Key | Used by | Purpose |
|-----|---------|---------|
| `PORT`, `HOST`, `NODE_ENV` | backend | API listen address |
| `DB_*` | backend | MySQL |
| `JWT_*`, `API_KEY` | backend | Auth + public website key |
| `CORS_ORIGIN` | backend | Allowed browser origins (admin UI + website) |
| `CLOUDINARY_*`, `OPENAI_*` | backend | Optional integrations |
| `VITE_API_URL`, `VITE_API_ORIGIN` | frontend | Where the admin UI calls the API |

**Link to website:** put the live website origin in `CORS_ORIGIN`. The website’s `VITE_API_KEY` must equal this portal’s `API_KEY`.

## Local development

```bash
# From repo root (starts admin API + admin UI + website)
./start.sh

# Or this portal only:
cd restaurant-admin
npm run install:all
npm run dev:api    # http://localhost:5000
npm run dev:web    # http://localhost:5173
```

## Hostinger (API + optional SPA)

1. Set production values in `.env` (`NODE_ENV=production`, real `DB_*`, strong `JWT_SECRET` / `API_KEY`, live `CORS_ORIGIN`).
2. Build and sync the admin UI into the API’s `public/` folder:

```bash
cd restaurant-admin/frontend
npm run build:hostinger
```

3. Deploy / restart **`restaurant-admin/backend`** (Node). The server serves `/api` and falls back to `index.html` for SPA routes (`/reports/combined`, `/pos`, …).

Optional: set `ADMIN_DIST` to an absolute path of the built SPA if it is not next to the backend.

## Separate static host for admin UI (Vercel / etc.)

1. Build with production API URL in `.env`:

```bash
VITE_API_URL=https://YOUR-ADMIN-API-HOST/api
VITE_API_ORIGIN=https://YOUR-ADMIN-API-HOST
```

2. Deploy `frontend/dist`.
3. Add that admin UI origin to `CORS_ORIGIN` on the API.

## Switching environments

Change URLs and keys in `.env` only — no code edits. Example: point staging admin UI at a staging API by changing `VITE_API_URL` / `VITE_API_ORIGIN` and matching `CORS_ORIGIN` on that API.
