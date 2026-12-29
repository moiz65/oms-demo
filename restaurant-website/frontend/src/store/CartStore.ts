// store/CartStore.ts
import { create } from "zustand";
import { persist } from "zustand/middleware";
import { trackAddToCart } from "@/lib/metaPixel";

export type CartAddon = {
  id: string;
  name: string;
  price: number;
};

export type CartMeal = CartAddon;

/** Expanded product lines for BOGO/offer bundles (used at checkout pricing). */
export type OfferBundleLine = {
  productId: string;
  name: string;
  price: number;
  qty: number;
  role: "buy" | "get";
};

export type CartItem = {
  id: string;
  productId: string;
  variationId?: string;
  hasUncostedExtras?: boolean;
  name: string;
  desc: string;
  price: number;
  currency: string;
  quantity: number;
  src: string;
  /** Paid extras (addon names) */
  addons?: string[];
  /** Bundle contents already covered by deal/product price */
  includedItems?: string[];
  selectedAddons?: CartAddon[];
  /** Make it Meal selections (names are display-only; the server prices them) */
  selectedMeals?: CartMeal[];
  specialInstructions?: string;
  /** When set, cart shows one deal line; checkout expands to these products */
  offerBundle?: {
    offerId: string;
    offerTitle: string;
    lines: OfferBundleLine[];
  };
};

type CartStore = {
  items: CartItem[];
  addItem: (item: Omit<CartItem, "quantity" | "id"> & { id?: string; quantity?: number }) => void;
  removeItem: (id: string) => void;
  updateQuantity: (id: string, quantity: number) => void;
  clearCart: () => void;
};

function buildLineId(item: {
  productId: string;
  selectedAddons?: CartAddon[];
  selectedMeals?: CartMeal[];
  specialInstructions?: string;
  offerBundle?: CartItem["offerBundle"];
}) {
  if (item.offerBundle?.offerId) {
    const lineKey = item.offerBundle.lines
      .map((l) => `${l.role}:${l.productId}x${l.qty}`)
      .sort()
      .join(",");
    return `offer:${item.offerBundle.offerId}|${lineKey}`;
  }
  const addonKey = (item.selectedAddons || [])
    .map((a) => a.id)
    .sort()
    .join(",");
  const mealKey = (item.selectedMeals || [])
    .map((m) => m.id)
    .sort()
    .join(",");
  const note = item.specialInstructions?.trim() || "";
  return `${item.productId}|${addonKey}|${mealKey}|${note}`;
}

export const useCartStore = create<CartStore>()(
  persist(
    (set) => ({
      items: [],
      addItem: (item) => {
        const productId = item.productId || item.id || "";
        const quantity = item.quantity || 1;
        const unitPrice = Number(item.price) || 0;
        trackAddToCart({
          id: productId || item.offerBundle?.offerId || "unknown",
          name: item.name,
          value: unitPrice,
          quantity,
          currency: "PKR",
          contents: item.offerBundle?.lines.map((line) => ({
            id: line.productId,
            quantity: line.qty * quantity,
            item_price: line.role === "get" ? 0 : line.price,
          })),
        });
        set((state) => {
          const lineId = item.id || buildLineId({ ...item, productId });
          const existing = state.items.find((i) => i.id === lineId);
          if (existing) {
            return {
              items: state.items.map((i) =>
                i.id === lineId ? { ...i, quantity: i.quantity + quantity } : i
              ),
            };
          }
          return {
            items: [
              ...state.items,
              {
                ...item,
                id: lineId,
                productId,
                quantity,
              },
            ],
          };
        });
      },
      removeItem: (id) =>
        set((state) => ({
          items: state.items.filter((i) => i.id !== id),
        })),
      updateQuantity: (id, quantity) =>
        set((state) => ({
          items:
            quantity <= 0
              ? state.items.filter((i) => i.id !== id)
              : state.items.map((i) => (i.id === id ? { ...i, quantity } : i)),
        })),
      clearCart: () => set({ items: [] }),
    }),
    {
      name: "cart-storage",
    }
  )
);
