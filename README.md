# Restaurant Ordering System

Two portals, each with **frontend**, **backend**, one **`.env`**, and a **HOSTING.md**. They connect only through environment URLs and keys.

```text
restaurant-admin/       Admin portal (SPA + Express API + MySQL)
  frontend/
  backend/
  .env                  ← single env for this portal 
  HOSTING.md

restaurant-website/     Customer ordering site (UI + SSR)
  frontend/
  backend/              SSR only — not a second MySQL API
  .env                  ← single env for this portal
  HOSTING.md

start.sh                Run API + admin UI + website locally
```

## How they link

| From | Env | Points to |
|------|-----|-----------|
| Website → Admin API | `restaurant-website/.env` → `VITE_API_URL`, `VITE_API_KEY` | Admin API host + matching `API_KEY` |
| Admin API → Website | `restaurant-admin/.env` → `CORS_ORIGIN` | Website origin(s) allowed in the browser |

Change those values to switch local / staging / production without editing source.

## Quick start

```bash
cp restaurant-admin/.env.example restaurant-admin/.env
cp restaurant-website/.env.example restaurant-website/.env
# Fill DB_* and secrets in restaurant-admin/.env

./start.sh
```

- Admin UI: http://localhost:5173  
- Website: http://localhost:8080  
- API: http://localhost:5000  

See each portal’s **HOSTING.md** for deploy steps.


