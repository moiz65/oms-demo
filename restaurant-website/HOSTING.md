# Restaurant Website — Hosting Guide

Customer ordering site: **frontend** (React) + **backend** (SSR entry for the website build).

> The MySQL / orders **REST API is not in this folder**. It lives in `restaurant-admin/backend`. This portal connects to it via `.env`.

## One env file

All configuration lives in **`restaurant-website/.env`**.

```bash
cp .env.example .env
```

| Key | Purpose |
|-----|---------|
| `VITE_API_URL` | Admin API base (e.g. `/api` with Vite proxy, or `https://host/api`) |
| `VITE_API_ORIGIN` | Origin for media `/uploads` when `VITE_API_URL` is relative |
| `VITE_API_KEY` | Must match `API_KEY` in `restaurant-admin/.env` |

When `VITE_API_URL` is relative (for example `/api`) and `VITE_API_ORIGIN` is an
absolute URL, the website sends API requests to that origin plus the API path.
This lets production use the backend origin while retaining `/api` as the path.
For Vercel, define these `VITE_*` variables for the website project and the
Production environment; Vite embeds them during the build, so redeploy after
changing them.

## Local development

```bash
# Repo root — starts admin API + both UIs
./start.sh

# Website only (admin API must already be on :5000)
cd restaurant-website
npm run install:all
npm run dev          # http://localhost:8080
```

Local `.env` typically uses the Vite proxy:

```bash
VITE_API_URL=/api
VITE_API_ORIGIN=http://localhost:5000
VITE_API_KEY=restaurant-public-api-key
```

## What is `backend/`?

SSR server source used by the frontend Vite / TanStack Start build (`server` entry). It does **not** run as a standalone Express/MySQL API. Dependencies live under `frontend/node_modules`.

## Production deploy (Vercel / static / Hostinger)

1. Point env at the **live admin API**:

```bash
VITE_API_URL=https://YOUR-ADMIN-API-HOST/api
VITE_API_ORIGIN=https://YOUR-ADMIN-API-HOST
VITE_API_KEY=same-as-admin-API_KEY
```

2. Build:

```bash
cd restaurant-website
npm run build
```

3. Deploy the build output from `frontend/` (project uses Nitro `vercel` preset by default).

4. On **restaurant-admin**, add this website’s HTTPS origin to `CORS_ORIGIN`.

## Switching environments

Change `VITE_API_URL` / `VITE_API_ORIGIN` / `VITE_API_KEY` in this portal’s `.env` to connect the same website code to local, staging, or production admin APIs — no code changes.
