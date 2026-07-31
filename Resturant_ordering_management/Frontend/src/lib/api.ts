const API_BASE = import.meta.env.VITE_API_URL || "/api";
const API_KEY = import.meta.env.VITE_API_KEY || "";

export type OrderItemPayload = {
  productId?: string;
  name: string;
  qty: number;
  price: number;
};

export type CreateOrderPayload = {
  customerName: string;
  customerEmail?: string;
  customerPhone?: string;
  items: OrderItemPayload[];
  notes?: string;
  status?: string;
  source?: string;
};

export type OrderResponse = {
  id: string;
  customerId?: string;
  customerName: string;
  customerEmail?: string;
  customerPhone?: string;
  items: Array<{
    id: string;
    productId?: string;
    name: string;
    qty: number;
    price: number;
  }>;
  total: number;
  status: string;
  notes?: string;
  source?: string;
  createdAt: string;
  updatedAt: string;
};

type CartItem = {
  id: string;
  productId?: string;
  name: string;
  price: number;
  quantity: number;
  addons?: string[];
  specialInstructions?: string;
};

export type WebsiteOrderData = {
  title: string;
  fullName: string;
  mobileNumber: string;
  alternateMobile?: string;
  deliveryAddress: string;
  nearestLandmark?: string;
  emailAddress: string;
  deliveryInstructions?: string;
  deliveryType: "delivery" | "pickup";
  branch?: string;
  paymentMethod: "card" | "cash" | "online";
  items: CartItem[];
  total: number;
};

async function parseResponse(response: Response) {
  const body = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(body.message || "Request failed");
  }
  return body.data;
}

export function buildOrderPayload(orderData: WebsiteOrderData): CreateOrderPayload {
  const noteLines = [
    `Delivery type: ${orderData.deliveryType}`,
    orderData.deliveryType === "pickup" && orderData.branch
      ? `Branch: ${orderData.branch}`
      : `Address: ${orderData.deliveryAddress}`,
    orderData.nearestLandmark ? `Landmark: ${orderData.nearestLandmark}` : null,
    `Payment: ${orderData.paymentMethod}`,
    orderData.alternateMobile ? `Alternate phone: ${orderData.alternateMobile}` : null,
    orderData.deliveryInstructions ? `Instructions: ${orderData.deliveryInstructions}` : null,
    ...orderData.items.flatMap((item) => {
      const lines: string[] = [];
      if (item.addons?.length) {
        lines.push(`${item.name} addons: ${item.addons.join(", ")}`);
      }
      if (item.specialInstructions) {
        lines.push(`${item.name} note: ${item.specialInstructions}`);
      }
      return lines;
    }),
  ].filter(Boolean);

  return {
    customerName: `${orderData.title} ${orderData.fullName}`.trim(),
    customerEmail: orderData.emailAddress.trim(),
    customerPhone: orderData.mobileNumber.trim(),
    items: orderData.items.map((item) => ({
      productId: item.productId || item.id,
      name: item.name,
      qty: item.quantity,
      price: item.price,
    })),
    notes: noteLines.join("\n"),
    status: "pending",
    source: "website",
  };
}

export async function createOrder(payload: CreateOrderPayload): Promise<OrderResponse> {
  const data = await parseResponse(
    await fetch(`${API_BASE}/orders`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(API_KEY ? { "x-api-key": API_KEY } : {}),
      },
      body: JSON.stringify(payload),
    }),
  );

  return data.order;
}

export type TrackingStatusMessage = {
  label: string;
  message: string;
  eta?: string | null;
};

export type TrackingSettings = {
  restaurantName: string;
  phone: string;
  supportEmail: string;
  address: string;
  logoUrl: string | null;
  helpText: string;
  pollIntervalSeconds: number;
  showRejectionReason: boolean;
  statusMessages: Record<string, TrackingStatusMessage>;
  trackingSteps: string[];
};

export type PublicOrder = {
  id: string;
  status: string;
  statusLabel: string;
  statusMessage: string;
  eta: string | null;
  items: Array<{ productId?: string | null; name: string; qty: number; price: number }>;
  total: number;
  createdAt: string;
  updatedAt: string;
  deliveryType?: string;
  address?: string;
  branch?: string;
  landmark?: string;
  payment?: string;
  instructions?: string;
  rejectionReason?: string;
  trackingSteps: string[];
  restaurant: {
    name: string;
    phone: string;
    supportEmail: string;
    address: string;
    logoUrl: string | null;
    helpText: string;
  };
  pollIntervalSeconds: number;
};

export type PublicReviewEligibility = {
  canReview: boolean;
  hasReview: boolean;
  reviewSummary: {
    id: string;
    overallRating: number;
    status: string;
    source: string;
    createdAt: string;
  } | null;
  items: Array<{ productId: string | null; name: string }>;
};

export type SubmitPublicReviewPayload = {
  overallRating: number;
  comment?: string;
  items?: Array<{
    productId?: string | null;
    productName: string;
    rating: number;
    comment?: string;
  }>;
};

export async function fetchPublicReviewEligibility(
  orderId: string,
  phone?: string,
): Promise<PublicReviewEligibility> {
  const query = phone ? `?phone=${encodeURIComponent(phone)}` : "";
  return parseResponse(await fetch(`${API_BASE}/public/orders/${orderId}/review${query}`));
}

export async function submitPublicReview(
  orderId: string,
  payload: SubmitPublicReviewPayload,
  phone?: string,
) {
  const query = phone ? `?phone=${encodeURIComponent(phone)}` : "";
  const data = await parseResponse(
    await fetch(`${API_BASE}/public/orders/${orderId}/review${query}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    }),
  );
  return data.review;
}

export async function fetchTrackingSettings(): Promise<TrackingSettings> {
  const data = await parseResponse(await fetch(`${API_BASE}/public/tracking-settings`));
  return data.settings;
}

export async function fetchPublicOrder(orderId: string, phone?: string): Promise<PublicOrder> {
  const query = phone ? `?phone=${encodeURIComponent(phone)}` : "";
  const data = await parseResponse(await fetch(`${API_BASE}/public/orders/${orderId}${query}`));
  return data.order;
}

export function formatOrderId(id: string) {
  if (!id) return "";
  const parts = id.split("_");
  const short = parts.length > 1 ? parts[parts.length - 1] : id;
  return `#${short.slice(0, 8)}`;
}

export type MenuAddon = {
  id: string;
  name: string;
  price: number;
  status?: string;
};

export type MenuDrink = {
  id: string;
  name: string;
  description?: string;
  price: number;
  stock?: number;
  image?: string;
  status?: string;
  sortOrder?: number;
};

export type MenuCategory = {
  id: string;
  name: string;
  slug: string;
  image?: string;
  sortOrder: number;
  productCount?: number;
};

export type MenuProduct = {
  id: string;
  name: string;
  description?: string;
  price: number;
  discountedPrice?: number | null;
  tag?: string;
  rating?: number;
  image?: string;
  categoryId?: string | null;
  categorySlug?: string;
  isFeatured?: boolean;
  sortOrder?: number;
  addons?: MenuAddon[];
};

export type DisplayProduct = {
  id: string;
  name: string;
  desc: string;
  price: number;
  currency: string;
  rating: number;
  tag?: string;
  src: string;
  discountedPrice?: number;
  addons: MenuAddon[];
};

function apiOrigin() {
  const base = import.meta.env.VITE_API_URL || "/api";
  if (base.startsWith("http")) {
    return base.replace(/\/api\/?$/, "");
  }
  if (typeof window !== "undefined") return window.location.origin;
  return "";
}

export function resolveMediaUrl(path?: string | null) {
  if (!path) return "";
  if (path.startsWith("http://") || path.startsWith("https://") || path.startsWith("data:")) {
    return path;
  }
  if (path.length <= 4 && !path.startsWith("/")) return "";
  const origin = apiOrigin();
  if (path.startsWith("/uploads")) return `${origin}${path}`;
  if (path.startsWith("/")) return `${origin}${path}`;
  return `${origin}/${path}`;
}

export function toDisplayProduct(product: MenuProduct): DisplayProduct {
  const src = resolveMediaUrl(product.image);
  return {
    id: product.id,
    name: product.name,
    desc: product.description || "",
    price: Number(product.price ?? 0),
    currency: "Rs ",
    rating: Number(product.rating ?? 4.5),
    tag: product.tag || undefined,
    src,
    discountedPrice:
      product.discountedPrice != null ? Number(product.discountedPrice) : undefined,
    addons: product.addons || [],
  };
}

export async function fetchPublicMenu(): Promise<{
  categories: MenuCategory[];
  products: MenuProduct[];
  addons: MenuAddon[];
  drinks: MenuDrink[];
}> {
  const data = await parseResponse(await fetch(`${API_BASE}/public/menu`));
  return {
    categories: data.categories || [],
    products: data.products || [],
    addons: data.addons || [],
    drinks: data.drinks || [],
  };
}

export type PublicDeal = {
  id: string;
  title: string;
  description?: string;
  badgeText?: string;
  image?: string;
  price?: number;
  originalPrice?: number | null;
  couponId?: string | null;
  discountId?: string | null;
  offerId?: string | null;
  startAt?: string | null;
  endAt?: string | null;
  daysOfWeek?: number[] | null;
  dailyStartTime?: string | null;
  dailyEndTime?: string | null;
  showCountdown?: boolean;
  active?: boolean;
  sortOrder?: number;
  couponCode?: string | null;
  discountName?: string | null;
  discountType?: string | null;
  discountValue?: number | null;
  offerTitle?: string | null;
  items?: Array<{
    id: string;
    itemType?: "product" | "drink" | "addon";
    productId?: string | null;
    drinkId?: string | null;
    addonId?: string | null;
    name: string;
    qty: number;
    unitPrice: number;
  }>;
};

export async function fetchPublicDeals(): Promise<PublicDeal[]> {
  const data = await parseResponse(await fetch(`${API_BASE}/public/deals`));
  return data.deals || [];
}

