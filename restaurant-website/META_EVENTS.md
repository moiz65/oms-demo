# Meta Pixel & Conversions API — verify events

Pixel ID is set via `VITE_META_PIXEL_ID` (website). Server Purchase uses admin env: `META_PIXEL_ID`, `META_APP_ID`, `META_APP_SECRET` (optional `META_CAPI_ACCESS_TOKEN`).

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

1. Open [Events Manager](https://business.facebook.com/events_manager) → select pixel `1875474837137212`.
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
