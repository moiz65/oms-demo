/** Meta Pixel — Events Manager standard ecommerce helpers */

export const META_PIXEL_ID =
  (import.meta.env.VITE_META_PIXEL_ID as string | undefined)?.trim() ||
  "1875474837137212";

export const META_CURRENCY = "PKR";

declare global {
  interface Window {
    fbq?: (...args: unknown[]) => void;
    _fbq?: (...args: unknown[]) => void;
  }
}

export type MetaContentItem = {
  id: string;
  quantity: number;
  item_price?: number;
};

function fbqReady() {
  return typeof window !== "undefined" && typeof window.fbq === "function";
}

function toContents(items?: MetaContentItem[]) {
  if (!items?.length) return undefined;
  return items
    .filter((c) => c.id)
    .map((c) => ({
      id: String(c.id),
      quantity: Math.max(1, Number(c.quantity) || 1),
      ...(Number.isFinite(Number(c.item_price))
        ? { item_price: Number(c.item_price) }
        : {}),
    }));
}

function contentIds(items?: MetaContentItem[]) {
  const ids = (items || []).map((c) => String(c.id)).filter(Boolean);
  return ids.length ? ids : undefined;
}

export function trackPageView() {
  if (!fbqReady()) return;
  window.fbq!("track", "PageView");
}

export function trackViewContent(params: {
  id: string;
  name?: string;
  value?: number;
  currency?: string;
  contentType?: string;
}) {
  if (!fbqReady() || !params.id) return;
  const value = Number(params.value);
  window.fbq!("track", "ViewContent", {
    content_ids: [String(params.id)],
    content_name: params.name || undefined,
    content_type: params.contentType || "product",
    value: Number.isFinite(value) && value >= 0 ? value : undefined,
    currency: params.currency || META_CURRENCY,
  });
}

export function trackAddToCart(params: {
  id: string;
  name?: string;
  value?: number;
  quantity?: number;
  currency?: string;
}) {
  if (!fbqReady() || !params.id) return;
  const qty = Math.max(1, Number(params.quantity) || 1);
  const unit = Number(params.value);
  const lineValue = Number.isFinite(unit) ? unit * qty : undefined;
  window.fbq!("track", "AddToCart", {
    content_ids: [String(params.id)],
    content_name: params.name || undefined,
    content_type: "product",
    contents: [
      {
        id: String(params.id),
        quantity: qty,
        ...(Number.isFinite(unit) ? { item_price: unit } : {}),
      },
    ],
    value: lineValue,
    currency: params.currency || META_CURRENCY,
  });
}

export function trackInitiateCheckout(params: {
  value: number;
  numItems: number;
  currency?: string;
  contents?: MetaContentItem[];
}) {
  if (!fbqReady()) return;
  const value = Number(params.value);
  const contents = toContents(params.contents);
  window.fbq!("track", "InitiateCheckout", {
    value: Number.isFinite(value) && value >= 0 ? value : 0,
    currency: params.currency || META_CURRENCY,
    num_items: Math.max(0, Number(params.numItems) || 0),
    content_ids: contentIds(params.contents),
    contents,
    content_type: "product",
  });
}

export function trackPurchase(params: {
  value: number;
  currency?: string;
  orderId?: string;
  contents?: MetaContentItem[];
  numItems?: number;
}) {
  if (!fbqReady()) return;
  const value = Number(params.value);
  if (!Number.isFinite(value) || value < 0) return;
  const contents = toContents(params.contents);
  window.fbq!(
    "track",
    "Purchase",
    {
      value,
      currency: params.currency || META_CURRENCY,
      content_ids: contentIds(params.contents),
      contents,
      content_type: "product",
      num_items: params.numItems,
    },
    params.orderId ? { eventID: params.orderId } : undefined,
  );
}

/** Inline bootstrap Meta asks to paste in <head> (init + first PageView). */
export const META_PIXEL_BOOTSTRAP = `
!function(f,b,e,v,n,t,s)
{if(f.fbq)return;n=f.fbq=function(){n.callMethod?
n.callMethod.apply(n,arguments):n.queue.push(arguments)};
if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';
n.queue=[];t=b.createElement(e);t.async=!0;
t.src=v;s=b.getElementsByTagName(e)[0];
s.parentNode.insertBefore(t,s)}(window, document,'script',
'https://connect.facebook.net/en_US/fbevents.js');
fbq('init', '${META_PIXEL_ID}');
fbq('track', 'PageView');
`.trim();
