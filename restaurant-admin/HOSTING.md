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
| `SMTP_*` | backend | Customer email notifications for order confirmation and status changes |
| `VITE_API_URL`, `VITE_API_ORIGIN` | frontend | Where the admin UI calls the API |

Image uploads use Cloudinary when configured and the API's `/uploads` route otherwise. Locally uploaded email banners and logos are embedded in customer emails, so the API does not need to be publicly reachable over HTTPS for email images.

Order emails are sent when an order is confirmed and whenever its status changes. Configure `SMTP_HOST`, `SMTP_FROM`, and any required `SMTP_USER` / `SMTP_PASSWORD` values in `.env`, then restart the API. Use port `465` with `SMTP_SECURE=true` for implicit TLS, or port `587` with `SMTP_SECURE=false` for STARTTLS. SMS notifications are not configured.

Abandoned-cart offer emails are sent directly using the configured SMTP account. Configure `SMTP_HOST`, `SMTP_FROM`, and any required `SMTP_USER` / `SMTP_PASSWORD` values in `.env`, then restart the API. Design the email under **Settings → Abandoned Cart Email**: reorder and edit the brand header, banner, urgency message, headline, cart items, offers, branch locations, app promo, buttons, and footer. The sent email renders enabled blocks in the same order as the editor; image URLs and button links must be public HTTPS URLs. On **Abandoned Carts**, choose a 1–100% coupon discount and code prefix before sending. Each recipient gets a unique, single-use coupon with a short random suffix and a seven-day expiry, plus a branch-specific free-delivery offer on orders above Rs 5,000. Customers can use one offer, not both. Use the `{{discountPercent}}` template token to show the selected coupon percentage in the email. Apply the database migrations when deploying the backend.

Order status update emails are also sent via the configured SMTP account when an order changes status. Customize their design separately under **Settings → Order Update Email**. Available tokens include `{{orderId}}`, `{{orderStatus}}`, `{{orderTotal}}`, `{{orderDate}}`, `{{branchName}}`, and `{{rejectionReason}}`, as well as customer and restaurant name tokens. Apply the database migrations when deploying the backend.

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
