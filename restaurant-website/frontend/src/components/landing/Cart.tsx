import { motion, AnimatePresence } from "motion/react";
import {
  ShoppingBag,
  X,
  Plus,
  Minus,
  Trash2,
  Truck,
  Calculator,
  Flame,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  ChevronUp,
  Tag,
  MessageSquare,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { formatAmount } from "@/lib/formatters";
import { useCartStore, type CartItem } from "@/store/CartStore";
import { useMenuStore } from "@/store/MenuStore";
import { isMenuItemAvailable, resolveMediaUrl } from "@/lib/api";

type CartProps = {
  isOpen: boolean;
  onClose: () => void;
  items: CartItem[];
  onUpdateQuantity: (id: string, quantity: number) => void;
  onRemoveItem: (id: string) => void;
  onCheckout?: () => void;
};

type DisplayRow =
  | { kind: "single"; item: CartItem }
  | {
      kind: "offer";
      key: string;
      title: string;
      src: string;
      currency: string;
      lineTotal: number;
      quantity: number;
      includedItems: string[];
      memberIds: string[];
    };

/** Group legacy multi-line BOGO rows ("Part of offer: …") into one deal card. */
function buildDisplayRows(items: CartItem[]): DisplayRow[] {
  const offerGroups = new Map<
    string,
    {
      title: string;
      src: string;
      currency: string;
      paidTotal: number;
      freeLabels: string[];
      paidLabels: string[];
      memberIds: string[];
      quantity: number;
    }
  >();
  const rows: DisplayRow[] = [];

  for (const item of items) {
    if (item.offerBundle) {
      rows.push({
        kind: "single",
        item: {
          ...item,
          includedItems:
            item.includedItems?.length
              ? item.includedItems
              : item.offerBundle.lines.map(
                  (l) =>
                    `${l.qty}× ${l.name}${l.role === "get" ? " (FREE)" : ""}`
                ),
        },
      });
      continue;
    }

    const match = item.specialInstructions?.match(
      /^Part of offer:\s*(.+?)\s*\((paid|free)/i
    );
    if (match) {
      const title = match[1].trim();
      const isFree = /free/i.test(match[2]);
      const existing = offerGroups.get(title) || {
        title,
        src: item.src,
        currency: item.currency,
        paidTotal: 0,
        freeLabels: [] as string[],
        paidLabels: [] as string[],
        memberIds: [] as string[],
        quantity: 1,
      };
      existing.memberIds.push(item.id);
      if (!existing.src && item.src) existing.src = item.src;
      const label = `${item.quantity}× ${item.name}`;
      if (isFree) {
        existing.freeLabels.push(`${label} (FREE)`);
      } else {
        existing.paidLabels.push(label);
        existing.paidTotal += item.price * item.quantity;
      }
      offerGroups.set(title, existing);
      continue;
    }

    rows.push({ kind: "single", item });
  }

  for (const group of offerGroups.values()) {
    rows.push({
      kind: "offer",
      key: `legacy-offer:${group.title}`,
      title: group.title,
      src: group.src,
      currency: group.currency,
      lineTotal: group.paidTotal,
      quantity: group.quantity,
      includedItems: [...group.paidLabels, ...group.freeLabels],
      memberIds: group.memberIds,
    });
  }

  return rows;
}

function getOrdinal(n: number) {
  const s = ["th", "st", "nd", "rd"];
  const v = n % 100;
  return n + (s[(v - 20) % 10] || s[v] || s[0]);
}

function getEstimatedDeliveryInfo() {
  const target = new Date(Date.now() + 45 * 60 * 1000);
  const months = [
    "January",
    "February",
    "March",
    "April",
    "May",
    "June",
    "July",
    "August",
    "September",
    "October",
    "November",
    "December",
  ];
  const month = months[target.getMonth()];
  const dayWithOrdinal = getOrdinal(target.getDate());
  const year = target.getFullYear();

  let hours = target.getHours();
  const minutes = target.getMinutes().toString().padStart(2, "0");
  const ampm = hours >= 12 ? "PM" : "AM";
  hours = hours % 12;
  hours = hours ? hours : 12;
  const strHours = hours.toString().padStart(2, "0");

  return {
    datePart: `${month} ${dayWithOrdinal}, ${year}`,
    timePart: `${strHours}:${minutes} ${ampm}`,
  };
}

const POPULAR_ITEMS_LIMIT = 8;
const FALLBACK_ITEM_IMAGE =
  "https://images.unsplash.com/photo-1541658016709-82535e94bc69?w=300&auto=format&fit=crop&q=80";
// Categories that pair well with almost any order (drinks, sides, desserts)
const COMPLEMENT_CATEGORY_PATTERN = /drink|beverage|shake|juice|side|fries|dessert|sweet/;

type PopularItem = { id: string; name: string; price: number; src: string };

export function Cart({
  isOpen,
  onClose,
  items,
  onUpdateQuantity,
  onRemoveItem,
  onCheckout,
}: CartProps) {
  const navigate = useNavigate();
  const addItem = useCartStore((s) => s.addItem);
  const menuDrinks = useMenuStore((s) => s.drinks);
  const menuProducts = useMenuStore((s) => s.products);

  const [isCheckingOut, setIsCheckingOut] = useState(false);
  const [expandedAddons, setExpandedAddons] = useState<Record<string, boolean>>({});
  const carouselRef = useRef<HTMLDivElement>(null);

  const displayRows = useMemo(() => buildDisplayRows(items), [items]);

  const subtotal = useMemo(() => {
    return displayRows.reduce((sum, row) => {
      if (row.kind === "single") {
        return sum + row.item.price * row.item.quantity;
      }
      return sum + row.lineTotal;
    }, 0);
  }, [displayRows]);

  // Delivery fee: standard Rs. 160 as shown in demo design (or 0 if empty)
  const deliveryFee = items.length > 0 ? 160 : 0;
  const grandTotal = subtotal + deliveryFee;

  const deliveryEstimate = useMemo(() => getEstimatedDeliveryInfo(), [isOpen]);

  // "Popular with your order": suggestions driven by what is currently in the cart
  const popularItems = useMemo<PopularItem[]>(() => {
    const inCartIds = new Set<string>();
    for (const item of items) {
      inCartIds.add(item.productId);
      for (const line of item.offerBundle?.lines ?? []) inCartIds.add(line.productId);
    }
    const cartCategoryIds = new Set(
      (menuProducts ?? [])
        .filter((p) => inCartIds.has(p.id) && p.categoryId)
        .map((p) => p.categoryId as string),
    );

    const scored: Array<PopularItem & { score: number; rating: number }> = [];

    for (const p of menuProducts ?? []) {
      if (inCartIds.has(p.id) || !isMenuItemAvailable(p)) continue;
      let score = 0;
      if (p.categoryId && cartCategoryIds.has(p.categoryId)) score += 3;
      if (COMPLEMENT_CATEGORY_PATTERN.test(p.categorySlug ?? "")) score += 2;
      if (p.isFeatured) score += 1;
      // Variation products are added with their first variation, like the product popup default
      const variation = p.variations?.[0];
      scored.push({
        id: p.id,
        name: variation ? `${p.name} (${variation.name})` : p.name,
        price: variation ? variation.discountedPrice ?? variation.price : p.discountedPrice ?? p.price,
        src: resolveMediaUrl(p.image) || FALLBACK_ITEM_IMAGE,
        score,
        rating: p.rating ?? 0,
      });
    }

    for (const d of menuDrinks ?? []) {
      if (inCartIds.has(d.id) || !isMenuItemAvailable(d)) continue;
      scored.push({
        id: d.id,
        name: d.name,
        price: d.price,
        src: resolveMediaUrl(d.image) || FALLBACK_ITEM_IMAGE,
        score: 2,
        rating: 0,
      });
    }

    return scored
      .sort((a, b) => b.score - a.score || b.rating - a.rating)
      .slice(0, POPULAR_ITEMS_LIMIT)
      .map(({ id, name, price, src }) => ({ id, name, price, src }));
  }, [items, menuDrinks, menuProducts]);

  useEffect(() => {
    document.body.style.overflow = isOpen ? "hidden" : "auto";
    return () => {
      document.body.style.overflow = "auto";
    };
  }, [isOpen]);

  const handleCheckout = () => {
    setIsCheckingOut(true);
    onClose();
    setTimeout(() => {
      setIsCheckingOut(false);
      if (onCheckout) onCheckout();
      else navigate({ to: "/checkout" });
    }, 300);
  };

  const removeOfferGroup = (memberIds: string[]) => {
    for (const id of memberIds) onRemoveItem(id);
  };

  const toggleAddons = (id: string) => {
    setExpandedAddons((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const scrollCarousel = (direction: "left" | "right") => {
    if (carouselRef.current) {
      const offset = direction === "left" ? -220 : 220;
      carouselRef.current.scrollBy({ left: offset, behavior: "smooth" });
    }
  };

  const handleAddPopular = (item: PopularItem) => {
    addItem({
      id: `popular-${item.id}-${Date.now()}`,
      productId: item.id,
      name: item.name,
      desc: "",
      price: item.price,
      currency: "Rs. ",
      quantity: 1,
      src: item.src,
    });
  };

  const handleAddMoreItems = () => {
    onClose();
    requestAnimationFrame(() => {
      const el =
        document.getElementById("menu-products") ||
        document.getElementById("menu") ||
        document.getElementById("deals");
      if (el) {
        el.scrollIntoView({ behavior: "smooth", block: "start" });
      }
    });
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm"
          onClick={onClose}
        >
          <motion.div
            initial={{ x: "100%" }}
            animate={{ x: 0 }}
            exit={{ x: "100%" }}
            transition={{ type: "spring", damping: 26, stiffness: 320 }}
            className="absolute right-0 top-0 h-full w-full max-w-md bg-[#f6f6f7] text-zinc-900 border-l border-zinc-200 shadow-2xl flex flex-col font-sans"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header: Pure Black with Bag Icon and Close */}
            <div className="sticky top-0 z-20 px-5 py-4 bg-black text-white flex items-center justify-between border-b border-zinc-800 shadow-sm">
              <div className="flex items-center gap-2.5">
                <ShoppingBag className="w-5 h-5 text-white stroke-[2]" />
                <h2 className="text-base font-bold tracking-tight text-white">
                  Your Cart
                </h2>
              </div>
              <button
                onClick={onClose}
                className="w-8 h-8 rounded-full bg-zinc-800/90 hover:bg-zinc-700 text-zinc-300 hover:text-white transition-colors flex items-center justify-center cursor-pointer"
                aria-label="Close cart"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Scrollable Content */}
            <div className="flex-1 overflow-y-auto p-4 space-y-3.5">
              {items.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-16 text-center">
                  <div className="h-20 w-20 rounded-full bg-white border border-zinc-200 flex items-center justify-center mb-4 shadow-xs">
                    <ShoppingBag className="h-10 w-10 text-zinc-400" />
                  </div>
                  <h3 className="text-base font-bold text-zinc-900 mb-1">
                    Your cart is empty
                  </h3>
                  <p className="text-sm text-zinc-500 mb-5 max-w-xs">
                    Add something delicious from the menu to get started.
                  </p>
                  <button
                    onClick={handleAddMoreItems}
                    className="inline-flex items-center gap-2 px-6 py-2.5 rounded-full bg-black hover:bg-zinc-800 text-white text-sm font-semibold cursor-pointer shadow-sm transition-all"
                  >
                    Browse menu
                    <ChevronRight className="h-4 w-4" />
                  </button>
                </div>
              ) : (
                <>
                  {/* Cart Items List */}
                  <div className="space-y-3">
                    {displayRows.map((row) => {
                      if (row.kind === "offer") {
                        const isExpanded = Boolean(expandedAddons[row.key]);
                        return (
                          <div
                            key={row.key}
                            className="bg-white rounded-2xl p-4 shadow-[0_2px_8px_rgba(0,0,0,0.04)] border border-zinc-200/80"
                          >
                            <div className="flex items-start justify-between gap-3">
                              <div className="w-16 h-16 rounded-xl bg-zinc-50 border border-zinc-100 p-1 flex items-center justify-center shrink-0 overflow-hidden">
                                {row.src ? (
                                  <img
                                    src={row.src}
                                    alt={row.title}
                                    className="w-full h-full object-contain"
                                  />
                                ) : (
                                  <Tag className="w-6 h-6 text-zinc-600" />
                                )}
                              </div>

                              <div className="flex-1 min-w-0">
                                <span className="text-[10px] font-bold uppercase tracking-wider text-red-600">
                                  Deal / Offer
                                </span>
                                <h4 className="font-bold text-[15px] text-zinc-900 leading-snug line-clamp-2">
                                  {row.title}
                                </h4>
                                <p className="font-bold text-sm text-zinc-900 mt-1">
                                  Rs. {formatAmount(row.lineTotal)}
                                </p>
                              </div>

                              <div className="shrink-0">
                                <button
                                  onClick={() => removeOfferGroup(row.memberIds)}
                                  className="flex items-center justify-center bg-zinc-100 hover:bg-red-50 text-red-500 rounded-full w-8 h-8 transition-colors cursor-pointer border border-zinc-200"
                                  aria-label={`Remove ${row.title}`}
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              </div>
                            </div>

                            {/* View Addons / Bundle lines toggle */}
                            <button
                              type="button"
                              onClick={() => toggleAddons(row.key)}
                              className="w-full text-xs font-semibold text-zinc-700 hover:text-zinc-900 flex items-center justify-center gap-1 cursor-pointer mt-3 pt-2.5 border-t border-zinc-100 transition-colors"
                            >
                              <span>
                                {isExpanded ? "Hide Details" : "View Add-ons"}
                              </span>
                              {isExpanded ? (
                                <ChevronUp className="w-3.5 h-3.5 text-zinc-600" />
                              ) : (
                                <ChevronDown className="w-3.5 h-3.5 text-zinc-600" />
                              )}
                            </button>

                            <AnimatePresence>
                              {isExpanded && (
                                <motion.div
                                  initial={{ height: 0, opacity: 0 }}
                                  animate={{ height: "auto", opacity: 1 }}
                                  exit={{ height: 0, opacity: 0 }}
                                  className="overflow-hidden pt-2 space-y-1 text-xs text-zinc-600 border-t border-zinc-100/60 mt-1"
                                >
                                  {row.includedItems.length > 0 ? (
                                    <div className="space-y-0.5">
                                      <p className="font-semibold text-zinc-700">
                                        Includes:
                                      </p>
                                      {row.includedItems.map((inc, i) => (
                                        <p
                                          key={i}
                                          className="text-zinc-500 pl-2 text-[11px]"
                                        >
                                          • {inc}
                                        </p>
                                      ))}
                                    </div>
                                  ) : (
                                    <p className="text-zinc-400 italic text-[11px]">
                                      No extra options
                                    </p>
                                  )}
                                </motion.div>
                              )}
                            </AnimatePresence>
                          </div>
                        );
                      }

                      const item = row.item;
                      const isOffer = Boolean(item.offerBundle);
                      const isExpanded = Boolean(expandedAddons[item.id]);

                      return (
                        <div
                          key={item.id}
                          className="bg-white rounded-2xl p-4 shadow-[0_2px_8px_rgba(0,0,0,0.04)] border border-zinc-200/80"
                        >
                          <div className="flex items-start justify-between gap-3">
                            <div className="w-16 h-16 rounded-xl bg-zinc-50 border border-zinc-100 p-1 flex items-center justify-center shrink-0 overflow-hidden">
                              {item.src ? (
                                <img
                                  src={item.src}
                                  alt={item.name}
                                  className="w-full h-full object-contain"
                                />
                              ) : (
                                <ShoppingBag className="w-6 h-6 text-zinc-400" />
                              )}
                            </div>

                            <div className="flex-1 min-w-0 pr-1">
                              {isOffer && (
                                <span className="text-[10px] font-bold uppercase tracking-wider text-red-600">
                                  Offer
                                </span>
                              )}
                              <h4 className="font-bold text-[15px] text-zinc-900 leading-snug line-clamp-2">
                                {item.name}
                              </h4>
                              <p className="font-bold text-sm text-zinc-900 mt-1">
                                Rs. {formatAmount(item.price * item.quantity)}
                              </p>
                            </div>

                            {/* Quantity Controls Pill */}
                            <div className="shrink-0">
                              <div className="flex items-center bg-zinc-100/90 border border-zinc-200/90 rounded-full px-2 py-1 gap-2.5 shadow-xs">
                                {item.quantity === 1 ? (
                                  <button
                                    type="button"
                                    onClick={() => onRemoveItem(item.id)}
                                    className="text-red-500 hover:text-red-600 transition-colors p-0.5 cursor-pointer flex items-center justify-center"
                                    aria-label="Remove item"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      onUpdateQuantity(
                                        item.id,
                                        Math.max(1, item.quantity - 1)
                                      )
                                    }
                                    className="text-zinc-700 hover:text-zinc-900 transition-colors p-0.5 cursor-pointer flex items-center justify-center"
                                    aria-label="Decrease quantity"
                                  >
                                    <Minus className="w-3.5 h-3.5" />
                                  </button>
                                )}

                                <span className="font-bold text-sm text-zinc-900 min-w-[14px] text-center select-none">
                                  {item.quantity}
                                </span>

                                <button
                                  type="button"
                                  onClick={() =>
                                    onUpdateQuantity(item.id, item.quantity + 1)
                                  }
                                  className="text-zinc-900 hover:text-black transition-colors p-0.5 cursor-pointer flex items-center justify-center"
                                  aria-label="Increase quantity"
                                >
                                  <Plus className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </div>
                          </div>

                          {/* View Add-ons toggle button */}
                          <button
                            type="button"
                            onClick={() => toggleAddons(item.id)}
                            className="w-full text-xs font-semibold text-zinc-700 hover:text-zinc-900 flex items-center justify-center gap-1 cursor-pointer mt-3 pt-2.5 border-t border-zinc-100 transition-colors"
                          >
                            <span>
                              {isExpanded ? "Hide Add-ons" : "View Add-ons"}
                            </span>
                            {isExpanded ? (
                              <ChevronUp className="w-3.5 h-3.5 text-zinc-600" />
                            ) : (
                              <ChevronDown className="w-3.5 h-3.5 text-zinc-600" />
                            )}
                          </button>

                          <AnimatePresence>
                            {isExpanded && (
                              <motion.div
                                initial={{ height: 0, opacity: 0 }}
                                animate={{ height: "auto", opacity: 1 }}
                                exit={{ height: 0, opacity: 0 }}
                                className="overflow-hidden pt-2 space-y-1.5 text-xs text-zinc-600 border-t border-zinc-100/60 mt-1"
                              >
                                {item.includedItems &&
                                item.includedItems.length > 0 ? (
                                  <div className="space-y-0.5">
                                    <p className="font-semibold text-zinc-700">
                                      Includes:
                                    </p>
                                    {item.includedItems.map((inc, i) => (
                                      <p
                                        key={i}
                                        className="text-zinc-500 pl-2 text-[11px]"
                                      >
                                        • {inc}
                                      </p>
                                    ))}
                                  </div>
                                ) : null}

                                {item.addons && item.addons.length > 0 ? (
                                  <div className="space-y-0.5">
                                    <p className="font-semibold text-zinc-700">
                                      Selected Add-ons:
                                    </p>
                                    {item.addons.map((addon, i) => (
                                      <p
                                        key={i}
                                        className="text-zinc-500 pl-2 text-[11px]"
                                      >
                                        + {addon}
                                      </p>
                                    ))}
                                  </div>
                                ) : null}

                                {item.specialInstructions ? (
                                  <div className="flex items-start gap-1 text-[11px] text-zinc-500 pt-0.5">
                                    <MessageSquare className="w-3.5 h-3.5 mt-0.5 shrink-0 text-zinc-400" />
                                    <span>
                                      Note: {item.specialInstructions}
                                    </span>
                                  </div>
                                ) : null}

                                {!item.addons?.length &&
                                !item.includedItems?.length &&
                                !item.specialInstructions ? (
                                  <p className="text-zinc-400 italic text-[11px] text-center py-0.5">
                                    Standard preparation (No custom add-ons)
                                  </p>
                                ) : null}
                              </motion.div>
                            )}
                          </AnimatePresence>
                        </div>
                      );
                    })}
                  </div>

                  {/* + Add more items Button */}
                  <button
                    type="button"
                    onClick={handleAddMoreItems}
                    className="w-full border-2 border-dashed border-zinc-300 hover:border-zinc-400 bg-white/70 hover:bg-white rounded-2xl py-3 px-4 flex items-center justify-center gap-1.5 font-bold text-sm text-zinc-800 cursor-pointer transition-all shadow-xs"
                  >
                    <span>+ Add more items</span>
                  </button>

                  {/* Popular with your order Section */}
                  {popularItems.length > 0 && (
                  <div className="space-y-2.5 pt-2">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <div className="w-1 h-4 bg-zinc-950 rounded-full" />
                        <Flame className="w-4 h-4 text-zinc-900" />
                        <h3 className="font-bold text-sm text-zinc-900">
                          Popular with your order
                        </h3>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => scrollCarousel("left")}
                          className="w-7 h-7 rounded-full bg-zinc-200/90 hover:bg-zinc-300 active:scale-95 text-zinc-700 flex items-center justify-center cursor-pointer transition-all"
                          aria-label="Previous items"
                        >
                          <ChevronLeft className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => scrollCarousel("right")}
                          className="w-7 h-7 rounded-full bg-zinc-950 hover:bg-black active:scale-95 text-white flex items-center justify-center cursor-pointer transition-all"
                          aria-label="Next items"
                        >
                          <ChevronRight className="w-4 h-4" />
                        </button>
                      </div>
                    </div>

                    <div
                      ref={carouselRef}
                      className="flex gap-3 overflow-x-auto pb-2 pt-1 scroll-smooth"
                      style={{
                        scrollbarWidth: "none",
                        msOverflowStyle: "none",
                      }}
                    >
                      {popularItems.map((item) => (
                        <div
                          key={item.id}
                          className="w-[110px] shrink-0 flex flex-col group select-none"
                        >
                          <div className="relative w-[110px] h-[95px] bg-white rounded-2xl p-2 border border-zinc-200/80 shadow-xs flex items-center justify-center overflow-hidden">
                            <img
                              src={item.src}
                              alt={item.name}
                              className="w-full h-full object-contain group-hover:scale-105 transition-transform duration-200"
                              loading="lazy"
                            />
                            <button
                              type="button"
                              onClick={() => handleAddPopular(item)}
                              className="absolute bottom-1.5 right-1.5 w-6 h-6 rounded-full bg-zinc-950 hover:bg-black text-white flex items-center justify-center shadow-md hover:scale-110 active:scale-90 transition-all cursor-pointer"
                              aria-label={`Add ${item.name}`}
                            >
                              <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
                            </button>
                          </div>
                          <span className="font-bold text-xs text-zinc-900 mt-1.5">
                            Rs. {formatAmount(item.price)}
                          </span>
                          <span
                            className="text-[11px] text-zinc-500 font-medium truncate w-full"
                            title={item.name}
                          >
                            {item.name}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                  )}

                  {/* Summary / Bill Card */}
                  <div className="bg-white rounded-2xl p-4 border border-zinc-200/80 shadow-xs space-y-3 mt-2">
                    <div className="flex items-center justify-between text-sm">
                      <div className="flex items-center gap-2.5 font-bold text-zinc-800">
                        <Calculator className="w-4 h-4 text-zinc-700" />
                        <span>Total</span>
                      </div>
                      <span className="font-bold text-zinc-900">
                        Rs. {formatAmount(subtotal)}
                      </span>
                    </div>

                    <div className="flex items-center justify-between text-sm">
                      <div className="flex items-center gap-2.5 font-bold text-zinc-800">
                        <Truck className="w-4 h-4 text-zinc-700" />
                        <span>Delivery Fee</span>
                      </div>
                      <span className="font-bold text-zinc-900">
                        Rs. {formatAmount(deliveryFee)}
                      </span>
                    </div>

                    <div className="pt-2 border-t border-zinc-100 flex items-center justify-between">
                      <span className="font-extrabold text-base text-zinc-900">
                        Grand Total
                      </span>
                      <span className="font-extrabold text-base text-zinc-900">
                        Rs. {formatAmount(grandTotal)}
                      </span>
                    </div>
                  </div>

                  {/* Checkout Button */}
                  <div className="pt-1 space-y-3">
                    <button
                      onClick={handleCheckout}
                      disabled={isCheckingOut}
                      className="w-full h-12 bg-zinc-950 hover:bg-black active:scale-[0.99] text-white font-bold text-sm rounded-xl flex items-center justify-center gap-2 shadow-md hover:shadow-lg transition-all cursor-pointer disabled:opacity-70"
                    >
                      <span>
                        {isCheckingOut ? "Processing…" : "Checkout"}
                      </span>
                      <ArrowRight className="w-4 h-4" />
                    </button>

                    {/* Delivery Estimate Box */}
                    <div className="pt-1 text-center sm:text-left">
                      <p className="text-xs text-zinc-500 font-normal leading-relaxed">
                        Your order will be delivered approximately in 45 minutes on
                      </p>
                      <div className="mt-1 flex items-center gap-1.5 flex-wrap">
                        <span className="font-bold text-xs text-zinc-900">
                          {deliveryEstimate.datePart}
                        </span>
                        <span className="text-xs text-zinc-500">at</span>
                        <span className="inline-block bg-zinc-200/90 text-zinc-900 font-bold text-xs px-2 py-0.5 rounded-md shadow-xs">
                          {deliveryEstimate.timePart}
                        </span>
                      </div>
                    </div>
                  </div>
                </>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
