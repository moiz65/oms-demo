import META, {
  type EventData,
  type EventMetaData,
  type StandardEvent,
} from "@adkit/meta-pixel";

export const META_PIXEL_ID =
  (import.meta.env.VITE_META_PIXEL_ID as string | undefined)?.trim() ||
  "1875474837137212";

export const META_CURRENCY = "PKR";

export type MetaContentItem = {
  id: string;
  quantity: number;
  item_price?: number;
};

type PendingEvent = {
  event: StandardEvent;
  data?: EventData;
  eventMetaData?: EventMetaData;
};

const pendingEvents: PendingEvent[] = [];
let initializationStarted = false;
let initializationFinished = false;
let trackingEnabled = false;

const API_BASE = import.meta.env.VITE_API_URL || "http://localhost:5000/api";

async function initializeMetaPixel() {
  if (initializationStarted || typeof window === "undefined") return;
  initializationStarted = true;

  let pixelId = META_PIXEL_ID;
  let integrationConfigured = false;
  try {
    const response = await fetch(`${API_BASE}/public/integrations/meta-pixel`);
    if (!response.ok) {
      throw new Error(`Integration status request failed (${response.status})`);
    }
    const body = await response.json();
    const integration = body?.data?.integration;
    integrationConfigured = Boolean(integration?.configured);
    if (integrationConfigured) {
      pixelId = integration.enabled ? String(integration.pixelId || "") : "";
    }
  } catch (error) {
    console.warn("[meta-pixel] Could not load integration status", error);
  }

  if (pixelId) {
    META.init({
      pixelIds: pixelId,
      autoTrackPageView: false,
      enableLocalhost: true,
    });
    trackingEnabled = META.isInitialized();
  }

  if (trackingEnabled) {
    META.track("PageView");
    for (const queued of pendingEvents) {
      META.track(queued.event, queued.data, queued.eventMetaData);
    }
  }
  pendingEvents.length = 0;
  initializationFinished = true;
}

function track(
  event: StandardEvent,
  data?: EventData,
  eventMetaData?: EventMetaData,
) {
  if (typeof window === "undefined") return;
  if (!initializationFinished) {
    pendingEvents.push({ event, data, eventMetaData });
    void initializeMetaPixel();
    return;
  }
  if (!trackingEnabled || !META.isInitialized()) return;
  META.track(event, data, eventMetaData);
}

if (typeof window !== "undefined") void initializeMetaPixel();

function toContents(items?: MetaContentItem[]) {
  if (!items?.length) return undefined;
  return items
    .filter((item) => item.id)
    .map((item) => ({
      id: String(item.id),
      quantity: Math.max(1, Number(item.quantity) || 1),
      ...(Number.isFinite(Number(item.item_price))
        ? { item_price: Number(item.item_price) }
        : {}),
    }));
}

function contentIds(items?: MetaContentItem[]) {
  const ids = (items || []).map((item) => String(item.id)).filter(Boolean);
  return ids.length ? ids : undefined;
}

export function trackPageView() {
  track("PageView");
}

export function trackViewContent(params: {
  id?: string;
  ids?: string[];
  name?: string;
  value?: number;
  currency?: string;
  contentType?: "product" | "product_group";
}) {
  const ids = [...new Set([...(params.ids || []), ...(params.id ? [params.id] : [])])]
    .map(String)
    .filter(Boolean);
  const value = Number(params.value);
  track("ViewContent", {
    content_ids: ids.length ? ids : undefined,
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
  contents?: MetaContentItem[];
}) {
  const quantity = Math.max(1, Number(params.quantity) || 1);
  const unitPrice = Number(params.value);
  const lineValue = Number.isFinite(unitPrice)
    ? unitPrice * quantity
    : undefined;
  const contents = toContents(params.contents) || (params.id ? [
    {
      id: String(params.id),
      quantity,
      ...(Number.isFinite(unitPrice) ? { item_price: unitPrice } : {}),
    },
  ] : []);
  if (!contents.length) return;

  track("AddToCart", {
    content_ids: contentIds(contents),
    content_name: params.name || undefined,
    content_type: "product",
    contents,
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
  const value = Number(params.value);
  const contents = toContents(params.contents);
  track("InitiateCheckout", {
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
  const value = Number(params.value);
  if (!Number.isFinite(value) || value < 0) return;
  const contents = toContents(params.contents);
  track(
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
