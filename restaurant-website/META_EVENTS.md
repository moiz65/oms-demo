# Meta Pixel & Conversions API — verify events

Meta Pixel can be connected in the admin portal under **Settings → Integration
Settings**; when configured there, the website receives only the enabled Pixel
ID from the public API and the server uses the encrypted access token. The
build-time `VITE_META_PIXEL_ID` and admin `META_PIXEL_ID`/app credential
environment variables remain fallbacks when no admin integration record exists.

## Events fired

| Event | Source | Trigger |
|-------|--------|---------|
| `PageView` | Browser Pixel | Every page + SPA route change |
| `ViewContent` | Browser Pixel | Open product / deal / BOGO offer modal |
| `AddToCart` | Browser Pixel | Any `addItem` in the cart store |
| `InitiateCheckout` | Browser Pixel | Open `/checkout` with items |
| `Purchase` | Browser Pixel + Conversions API | Successful website order (`event_id` = order id) |

Currency: **PKR**.

## Test checklist (after deploy)

1. Open [Events Manager](https://business.facebook.com/events_manager) → select the pixel configured by `VITE_META_PIXEL_ID`.
2. Open **Test events**. Optionally set `META_TEST_EVENT_CODE` on the admin API to the code shown there (server Purchase only).
3. Install [Meta Pixel Helper](https://chrome.google.com/webstore/detail/meta-pixel-helper/fdgfkebogiimcoedlicjlajpkdmockpc) (Chrome).
4. On the live site:
   - Load home → expect `PageView`
   - Open a product → `ViewContent`
   - Add to cart → `AddToCart`
   - Go to checkout → `InitiateCheckout`
   - Place a real/test order → `Purchase` (browser). Within a minute, Events Manager should also show a server `Purchase` (or one deduped event).
5. Confirm Purchase value/currency match the order total (PKR).

## Prefer a Conversions API token

App ID + App Secret fall back to an app access token. For production, generate a token in Events Manager → **Settings** → **Conversions API** → **Generate access token**, then set on admin:

```env
META_CAPI_ACCESS_TOKEN=your_token_here
```

## Deduplication

Browser and server both send `eventID` / `event_id` = order id so Meta counts one Purchase.

## Sync products to a Meta catalog

Pixel events report product activity; they do not import products into Commerce
Manager. The admin API exposes a scheduled CSV feed at
`https://YOUR-ADMIN-API-HOST/api/public/meta-catalog.csv`. Set
`META_CATALOG_WEBSITE_URL` in `restaurant-admin/.env` to the public website
origin, and set `META_CATALOG_MEDIA_BASE_URL` if product images use relative
`/uploads/...` URLs (otherwise `VITE_API_ORIGIN` is used). The feed includes
active and out-of-stock products, drinks, add-ons, and deals with public images.
Its IDs match event IDs: product/drink IDs are unchanged, add-ons use
`addon:<id>`, and deals use `deal:<id>`. Offers report their selected catalog
product IDs in events instead of a non-catalog `offer:<id>`.

In Commerce Manager, add this URL as a scheduled data feed and set a refresh
schedule. Check the feed diagnostics there for any rejected products. Product
cards on the website also expose Schema.org Product/Offer microdata, but that
markup is not a replacement for the catalog feed.
