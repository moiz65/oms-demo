import { AnimatePresence, motion } from "motion/react";
import { Minus, Plus, ShoppingBag, Star, Utensils, X } from "lucide-react";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { SectionHeader } from "./HotDeals";
import { Skeleton } from "../ui/skeleton";
import { useCartStore } from "@/store/CartStore";
import { useMenuStore } from "@/store/MenuStore";
import { useWebsiteTheme } from "@/components/ThemeProvider";
import {
  resolveMediaUrl,
  type DisplayProduct,
  type MenuAddon,
  type MenuDrink,
  type ProductVariation,
} from "@/lib/api";
import { formatAmount } from "@/lib/formatters";
import { META_CURRENCY, trackViewContent } from "@/lib/metaPixel";

/* ================================================================== */
/* Layout definitions                                                  */
/* ================================================================== */

export type ProductCardLayout =
  | "classic" // vertical card, 4:3 image on top
  | "horizontal" // image left, details right
  | "overlay" // 4:5 poster, gradient + text on image
  | "tile" // compact square tile, centered text
  | "row" // text-first menu row, thumbnail right
  | "minimal" // borderless, big square image, clean text below
  | "glass" // 4:5 image with floating frosted info panel
  | "banner" // wide hero card, text left / big image right
  | "round" // circular image overlapping the card top
  | "mini"; // dense one-line item with small thumbnail

export const PRODUCT_CARD_LAYOUTS: { id: ProductCardLayout; label: string }[] = [
  { id: "classic", label: "Classic" },
  { id: "horizontal", label: "Split" },
  { id: "overlay", label: "Poster" },
  { id: "tile", label: "Compact" },
  { id: "row", label: "List" },
  { id: "minimal", label: "Minimal" },
  { id: "glass", label: "Glass" },
  { id: "banner", label: "Banner" },
  { id: "round", label: "Round" },
  { id: "mini", label: "Dense" },
];

/** Grid classes tuned for each layout (used on the grid wrapper). */
export const layoutGridClass: Record<ProductCardLayout, string> = {
  classic: "grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-6",
  horizontal: "grid-cols-2 sm:grid-cols-1 lg:grid-cols-2 gap-3 sm:gap-5",
  overlay: "grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-5",
  tile: "grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4",
  row: "grid-cols-2 sm:grid-cols-2 lg:grid-cols-4 gap-x-3 sm:gap-x-6 gap-y-0",
  minimal: "grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-x-4 gap-y-8 sm:gap-x-6",
  glass: "grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-6",
  banner: "grid-cols-2 sm:grid-cols-1 md:grid-cols-2 gap-3 sm:gap-6",
  round: "grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-x-4 gap-y-14 pt-12",
  mini: "grid-cols-2 sm:grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3",
};

const SKELETON_COUNT: Record<ProductCardLayout, number> = {
  classic: 4,
  horizontal: 4,
  overlay: 4,
  tile: 4,
  row: 4,
  minimal: 4,
  glass: 3,
  banner: 2,
  round: 4,
  mini: 6,
};

const LAYOUT_IDS = PRODUCT_CARD_LAYOUTS.map((l) => l.id) as string[];

/** Maps the theme's `cardLayout` value to a card layout. Accepts layout ids directly, plus aliases. */
function cardLayoutForTheme(value: string): ProductCardLayout {
  if (LAYOUT_IDS.includes(value)) return value as ProductCardLayout;
  switch (value) {
    case "split":
      return "horizontal";
    case "compact":
      return "tile";
    case "list":
      return "row";
    case "dense":
      return "mini";
    case "magazine":
      return "minimal";
    case "featured":
      return "banner";
    case "circle":
      return "round";
    default:
      return "classic";
  }
}

type CardProps = {
  p: DisplayProduct;
  i: number;
  onAddToCart: () => void;
  layout?: ProductCardLayout;
  compactDesktop?: boolean;
};

type ProductSectionProps = {
  title?: string;
  eyebrow?: string;
  subtitle?: string;
  products: DisplayProduct[];
  loading?: boolean;
  emptyMessage?: string;
  showHeader?: boolean;
  enableDrinks?: boolean;
  sectionId?: string;
  /** Force a specific card layout. When omitted, the website theme decides. */
  cardLayout?: ProductCardLayout;
  /** Rank available, popular, tagged, and discounted products first. */
  smartSort?: boolean;
};

/* ================================================================== */
/* ProductSection                                                      */
/* ================================================================== */

export function ProductSection({
  title = "Popular Items",
  eyebrow = "Featured",
  subtitle = "Hand-picked favorites trending this week.",
  products,
  loading = false,
  emptyMessage = "No items available right now.",
  showHeader = true,
  enableDrinks = false,
  sectionId,
  cardLayout: cardLayoutProp,
  smartSort = false,
}: ProductSectionProps) {
  const { layout } = useWebsiteTheme();
  const [selectedProduct, setSelectedProduct] = useState<DisplayProduct | null>(null);
  const [quantity, setQuantity] = useState(1);
  const [instructions, setInstructions] = useState("");
  const [selectedAddonIds, setSelectedAddonIds] = useState<string[]>([]);
  const [selectedVariationId, setSelectedVariationId] = useState("");
  const [selectedDrinkId, setSelectedDrinkId] = useState("");
  const [showSuccess, setShowSuccess] = useState(false);
  const closeTimerRef = useRef<number | null>(null);
  const addItem = useCartStore((state) => state.addItem);
  const menuDrinks = useMenuStore((state) => state.drinks);
  const cardLayout = cardLayoutProp ?? cardLayoutForTheme(layout.cardLayout);
  const compactDesktop = layout.productColumns === "3" || layout.productColumns === "4";
  const rankedProducts = useMemo(
    () =>
      smartSort
        ? products
            .map((product, sourceIndex) => ({
              product,
              sourceIndex,
              score: getProductScore(product),
            }))
            .sort(
              (a, b) =>
                b.score - a.score ||
                (a.product.sortOrder ?? 0) - (b.product.sortOrder ?? 0) ||
                a.sourceIndex - b.sourceIndex,
            )
            .map(({ product }) => product)
        : products,
    [products, smartSort],
  );

  const variations: ProductVariation[] = Array.isArray(selectedProduct?.variations)
    ? selectedProduct!.variations!
    : [];
  const selectedVariation =
    variations.find((variation) => variation.id === selectedVariationId) || variations[0] || null;
  const addons: MenuAddon[] = selectedProduct?.addons || [];
  const drinkOptions: MenuDrink[] = enableDrinks
    ? [...menuDrinks]
        .filter((drink) => drink.status !== "inactive")
        .sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0))
    : [];
  const selectedDrink = drinkOptions.find((drink) => drink.id === selectedDrinkId) || null;

  const openPopup = (product: DisplayProduct) => {
    if (closeTimerRef.current != null) {
      window.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
    setSelectedProduct(product);
    setQuantity(1);
    setInstructions("");
    setSelectedAddonIds([]);
    setSelectedVariationId(product.variations?.[0]?.id || "");
    setSelectedDrinkId("");
    setShowSuccess(false);
    document.body.style.overflow = "hidden";
    trackViewContent({
      id: product.id,
      name: product.name,
      value:
        product.discountedPrice != null && product.discountedPrice > 0
          ? product.discountedPrice
          : product.price,
      currency: "PKR",
    });
  };

  const closePopup = () => {
    if (closeTimerRef.current != null) {
      window.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
    setSelectedProduct(null);
    document.body.style.overflow = "auto";
  };

  useEffect(() => {
    if (!selectedProduct) return;

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") closePopup();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = "auto";
    };
  }, [selectedProduct]);

  const selectedAddons = addons.filter((addon) => selectedAddonIds.includes(addon.id));

  const pricing = (() => {
    if (!selectedProduct) return { unit: 0, original: 0 };
    const base = Number(
      selectedVariation ? selectedVariation.price || 0 : selectedProduct.price,
    );
    // A selected size uses ONLY its own sale price (never the product-level one).
    const rawSale = selectedVariation
      ? selectedVariation.discountedPrice
      : selectedProduct.discountedPrice;
    const unit =
      rawSale != null && Number(rawSale) > 0 && Number(rawSale) < base ? Number(rawSale) : base;
    const extras =
      selectedAddons.reduce((sum, addon) => sum + Number(addon.price || 0), 0) +
      Number(selectedDrink?.price || 0);
    return { unit: unit + extras, original: base + extras };
  })();

  const handleAddToCart = () => {
    if (!selectedProduct || selectedProduct.outOfStock) return;
    const notes = [
      instructions.trim(),
      selectedVariation ? `Size: ${selectedVariation.name}` : "",
      selectedDrink ? `Drink: ${selectedDrink.name}` : "",
    ]
      .filter(Boolean)
      .join(" · ");
    const name = selectedVariation
      ? `${selectedProduct.name} (${selectedVariation.name})`
      : selectedProduct.name;

    addItem({
      productId: selectedProduct.id,
      name: selectedDrink ? `${name} + ${selectedDrink.name}` : name,
      desc: selectedProduct.desc,
      price: pricing.unit,
      currency: selectedProduct.currency,
      src: selectedProduct.src,
      addons: selectedAddons.map((addon) => addon.name),
      selectedAddons,
      specialInstructions: notes || undefined,
      quantity,
    });
    setShowSuccess(true);
    closeTimerRef.current = window.setTimeout(closePopup, 1200);
  };

  return (
    <>
      <section
        id={sectionId}
        data-theme-section
        className={showHeader ? "theme-section-pad theme-scroll-clear" : "py-4 lg:py-6"}
      >
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          {showHeader ? (
            <SectionHeader eyebrow={eyebrow} title={title} subtitle={subtitle} />
          ) : null}
          <div
            className={`${showHeader ? "mt-12" : "mt-6"} theme-product-grid grid ${layoutGridClass[cardLayout]}`}
          >
            {loading
              ? Array.from({ length: SKELETON_COUNT[cardLayout] }, (_, index) => (
                  <ProductSkeleton key={index} layout={cardLayout} compactDesktop={compactDesktop} />
                ))
              : rankedProducts.length === 0
                ? emptyMessage && (
                    <p className="col-span-full py-12 text-center text-muted-foreground">
                      {emptyMessage}
                    </p>
                  )
                : rankedProducts.map((product, index) => (
                    <ProductCard
                      key={product.id}
                      p={product}
                      i={index}
                      layout={cardLayout}
                      compactDesktop={compactDesktop}
                      onAddToCart={() => openPopup(product)}
                    />
                  ))}
          </div>
        </div>
      </section>

      <AnimatePresence>
        {selectedProduct ? (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm"
            onClick={closePopup}
          >
            <motion.div
              role="dialog"
              aria-modal="true"
              aria-label={`${selectedProduct.name} options`}
              initial={{ scale: 0.9, opacity: 0, y: 20 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.9, opacity: 0, y: 20 }}
              transition={{ type: "spring", damping: 25, stiffness: 300 }}
              className="relative max-h-[90vh] w-full max-w-4xl overflow-y-auto rounded-3xl border border-border bg-card shadow-2xl"
              onClick={(event) => event.stopPropagation()}
            >
              <button
                type="button"
                aria-label="Close product options"
                onClick={closePopup}
                className="absolute top-4 right-4 z-10 grid h-10 w-10 cursor-pointer place-items-center rounded-full border border-border bg-background/80 backdrop-blur transition-colors hover:bg-primary hover:text-primary-foreground"
              >
                <X className="h-4 w-4" />
              </button>
              <div className="grid gap-6 p-6 md:grid-cols-2">
                <div className="relative aspect-square overflow-hidden rounded-2xl border border-border bg-gradient-to-br from-surface to-card">
                  {selectedProduct.src ? (
                    <img
                      src={selectedProduct.src}
                      alt={selectedProduct.name}
                      className={`h-full w-full object-cover ${selectedProduct.outOfStock ? "opacity-60 grayscale" : ""}`}
                    />
                  ) : null}
                  {selectedProduct.outOfStock ? (
                    <span className="absolute top-3 left-3 rounded-full bg-primary px-3 py-1 text-[11px] font-bold tracking-wide text-primary-foreground uppercase shadow-glow">
                      Out of stock
                    </span>
                  ) : null}
                </div>
                <div className="flex flex-col gap-4">
                  <div>
                    <h2 className="text-2xl font-bold">{selectedProduct.name}</h2>
                    <p className="mt-1 text-sm text-muted-foreground">{selectedProduct.desc}</p>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="text-2xl font-bold text-primary">
                      {selectedProduct.currency}
                      {formatAmount(pricing.unit * quantity)}
                    </span>
                    {pricing.unit < pricing.original ? (
                      <span className="text-sm font-semibold text-primary line-through decoration-primary/80 decoration-2">
                        {selectedProduct.currency}
                        {formatAmount(pricing.original * quantity)}
                      </span>
                    ) : null}
                  </div>

                  {variations.length ? (
                    <OptionGroup title="Choose size">
                      {variations.map((variation) => {
                        const sale =
                          variation.discountedPrice != null &&
                          Number(variation.discountedPrice) > 0 &&
                          Number(variation.discountedPrice) < Number(variation.price)
                            ? Number(variation.discountedPrice)
                            : null;
                        return (
                          <label
                            key={variation.id}
                            className="flex cursor-pointer items-center justify-between rounded-xl border border-border p-3 transition-colors hover:border-primary/50"
                          >
                            <span className="flex items-center gap-3 text-sm font-medium">
                              <input
                                type="radio"
                                name="product-variation"
                                className="h-4 w-4 cursor-pointer"
                                checked={
                                  (selectedVariationId || variations[0]?.id) === variation.id
                                }
                                onChange={() => setSelectedVariationId(variation.id)}
                              />
                              {variation.name}
                            </span>
                            <span className="text-sm font-medium tabular-nums">
                              {sale != null ? (
                                <>
                                  <span className="mr-1.5 text-muted-foreground line-through">
                                    {selectedProduct.currency}
                                    {formatAmount(variation.price)}
                                  </span>
                                  {selectedProduct.currency}
                                  {formatAmount(sale)}
                                </>
                              ) : (
                                <>
                                  {selectedProduct.currency}
                                  {formatAmount(variation.price)}
                                </>
                              )}
                            </span>
                          </label>
                        );
                      })}
                    </OptionGroup>
                  ) : null}

                  {drinkOptions.length ? (
                    <OptionGroup title="Add a drink">
                      <p className="text-xs text-muted-foreground">
                        Optional — pick one to add with this item.
                      </p>
                      <select
                        value={selectedDrinkId}
                        onChange={(event) => setSelectedDrinkId(event.target.value)}
                        className="w-full rounded-xl border border-border bg-surface px-3 py-2.5 text-sm focus:border-primary focus:outline-none"
                      >
                        <option value="">No drink</option>
                        {drinkOptions.map((drink) => (
                          <option key={drink.id} value={drink.id}>
                            {drink.name} — {selectedProduct.currency}
                            {formatAmount(drink.price || 0)}
                          </option>
                        ))}
                      </select>
                      {selectedDrink?.image ? (
                        <div className="flex items-center gap-2 text-xs text-muted-foreground">
                          <img
                            src={resolveMediaUrl(selectedDrink.image)}
                            alt=""
                            className="h-8 w-8 rounded-lg object-cover"
                          />
                          {selectedDrink.name}
                        </div>
                      ) : null}
                    </OptionGroup>
                  ) : null}

                  {addons.length ? (
                    <OptionGroup title="Add-ons">
                      {addons.map((addon) => (
                        <label
                          key={addon.id}
                          className="flex cursor-pointer items-center justify-between rounded-xl border border-border p-3 transition-colors hover:border-primary/50"
                        >
                          <span className="flex items-center gap-3 text-sm">
                            <input
                              type="checkbox"
                              className="h-4 w-4 cursor-pointer rounded"
                              checked={selectedAddonIds.includes(addon.id)}
                              onChange={() =>
                                setSelectedAddonIds((current) =>
                                  current.includes(addon.id)
                                    ? current.filter((id) => id !== addon.id)
                                    : [...current, addon.id],
                                )
                              }
                            />
                            {addon.name}
                          </span>
                          <span className="text-sm font-medium tabular-nums">
                            {addon.originalPrice != null &&
                            Number(addon.originalPrice) > Number(addon.price) ? (
                              <>
                                <span className="mr-1.5 text-muted-foreground line-through">
                                  {selectedProduct.currency}
                                  {formatAmount(addon.originalPrice)}
                                </span>
                                {selectedProduct.currency}
                                {formatAmount(addon.price)}
                              </>
                            ) : (
                              <>
                                {selectedProduct.currency}
                                {formatAmount(addon.price)}
                              </>
                            )}
                          </span>
                        </label>
                      ))}
                    </OptionGroup>
                  ) : null}

                  <OptionGroup title="Special Instructions">
                    <textarea
                      value={instructions}
                      onChange={(event) => setInstructions(event.target.value)}
                      placeholder="Add any special requests..."
                      rows={2}
                      className="w-full resize-none rounded-xl border border-border bg-surface px-3 py-2 text-sm transition-colors focus:border-primary focus:outline-none"
                    />
                  </OptionGroup>

                  <div className="mt-auto border-t border-border pt-4">
                    {selectedProduct.outOfStock ? (
                      <p className="rounded-2xl border border-primary/30 bg-primary/10 px-4 py-3 text-center text-sm font-medium text-primary">
                        This item is out of stock and cannot be added to the cart.
                      </p>
                    ) : (
                      <div className="flex items-center gap-4">
                        <div className="flex items-center gap-2 rounded-full border border-border bg-surface p-1">
                          <button
                            type="button"
                            aria-label="Decrease quantity"
                            onClick={() => setQuantity((current) => Math.max(1, current - 1))}
                            className="grid h-8 w-8 cursor-pointer place-items-center rounded-full transition-colors hover:bg-primary/10"
                          >
                            <Minus className="h-3 w-3" />
                          </button>
                          <span className="w-8 text-center text-sm font-medium">{quantity}</span>
                          <button
                            type="button"
                            aria-label="Increase quantity"
                            onClick={() => setQuantity((current) => current + 1)}
                            className="grid h-8 w-8 cursor-pointer place-items-center rounded-full transition-colors hover:bg-primary/10"
                          >
                            <Plus className="h-3 w-3" />
                          </button>
                        </div>
                        <button
                          type="button"
                          onClick={handleAddToCart}
                          className="inline-flex h-12 flex-1 cursor-pointer items-center justify-center gap-2 rounded-full bg-gradient-primary px-6 font-medium text-primary-foreground shadow-glow transition-all hover:scale-[1.02] active:scale-[0.98]"
                        >
                          <ShoppingBag className="h-4 w-4" />
                          Add to Cart — {selectedProduct.currency}
                          {formatAmount(pricing.unit * quantity)}
                        </button>
                      </div>
                    )}
                  </div>
                  <AnimatePresence>
                    {showSuccess ? (
                      <motion.div
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: 10 }}
                        className="absolute bottom-24 left-1/2 -translate-x-1/2 rounded-full bg-gradient-primary px-6 py-3 text-sm font-medium text-primary-foreground shadow-lg"
                      >
                        Added to cart!
                      </motion.div>
                    ) : null}
                  </AnimatePresence>
                </div>
              </div>
            </motion.div>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </>
  );
}

function OptionGroup({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="space-y-2 border-t border-border pt-4">
      <h3 className="text-sm font-semibold">{title}</h3>
      {children}
    </div>
  );
}

/* ================================================================== */
/* Skeletons (one per layout so loading never "jumps")                 */
/* ================================================================== */

function ProductSkeleton({ layout, compactDesktop }: { layout: ProductCardLayout; compactDesktop: boolean }) {
  switch (layout) {
    case "row":
      return (
        <div className={`flex flex-col-reverse items-stretch gap-3 border-b border-border py-4 sm:flex-row sm:items-center sm:gap-4 ${compactDesktop ? "lg:flex-col-reverse lg:items-stretch lg:gap-3" : ""}`}>
          <div className="flex-1 space-y-2">
            <Skeleton className="h-4 w-1/2" />
            <Skeleton className="h-3 w-full" />
            <Skeleton className="h-3 w-1/3" />
          </div>
          <Skeleton className={`aspect-square w-full shrink-0 rounded-2xl sm:aspect-auto sm:h-28 sm:w-28 ${compactDesktop ? "lg:aspect-square lg:h-auto lg:w-full" : ""}`} />
        </div>
      );
    case "horizontal":
      return (
        <div className={`flex min-h-[8.5rem] flex-col overflow-hidden rounded-3xl border border-border bg-card sm:flex-row ${compactDesktop ? "lg:flex-col" : ""}`}>
          <Skeleton className={`aspect-[4/3] w-full shrink-0 rounded-none border-0 sm:aspect-auto sm:w-44 ${compactDesktop ? "lg:aspect-[4/3] lg:w-full" : ""}`} />
          <div className="min-w-0 flex-1 space-y-3 p-3 sm:p-4">
            <Skeleton className="h-4 w-3/4" />
            <Skeleton className="h-3 w-full" />
            <Skeleton className="h-3 w-2/3" />
            <div className="flex items-center justify-between pt-2">
              <Skeleton className="h-6 w-20" />
              <Skeleton className="h-9 w-9 rounded-full" />
            </div>
          </div>
        </div>
      );
    case "overlay":
    case "glass":
      return <Skeleton className="aspect-[4/5] rounded-3xl" />;
    case "tile":
      return (
        <div className="rounded-3xl border border-border bg-card p-3">
          <Skeleton className="aspect-square w-full rounded-2xl" />
          <Skeleton className="mx-auto mt-3 h-4 w-3/4" />
          <Skeleton className="mx-auto mt-2 h-3 w-1/3" />
          <Skeleton className="mt-3 h-9 w-full rounded-full" />
        </div>
      );
    case "minimal":
      return (
        <div>
          <Skeleton className="aspect-square w-full rounded-3xl" />
          <Skeleton className="mt-3 h-4 w-3/4" />
          <Skeleton className="mt-2 h-3 w-full" />
          <div className="mt-3 flex items-center justify-between">
            <Skeleton className="h-6 w-16" />
            <Skeleton className="h-9 w-9 rounded-full" />
          </div>
        </div>
      );
    case "banner":
      return (
        <div className={`flex min-h-[12rem] flex-col-reverse overflow-hidden rounded-3xl border border-border bg-card sm:flex-row ${compactDesktop ? "lg:flex-col-reverse" : ""}`}>
          <div className="min-w-0 flex-1 space-y-3 p-3 sm:p-6">
            <Skeleton className="h-5 w-16 rounded-full" />
            <Skeleton className="h-6 w-3/4" />
            <Skeleton className="h-3 w-full" />
            <Skeleton className="h-3 w-2/3" />
            <Skeleton className="mt-4 h-10 w-32 rounded-full" />
          </div>
          <Skeleton className={`m-3 mb-0 aspect-[4/3] shrink-0 rounded-2xl sm:mb-3 sm:aspect-auto sm:w-[45%] ${compactDesktop ? "lg:mb-0 lg:aspect-[4/3] lg:w-auto" : ""}`} />
        </div>
      );
    case "round":
      return (
        <div className="relative rounded-3xl border border-border bg-card px-3 pt-20 pb-4 sm:pt-24">
          <Skeleton className="absolute -top-10 left-1/2 h-28 w-28 -translate-x-1/2 rounded-full sm:h-32 sm:w-32" />
          <Skeleton className="mx-auto h-4 w-3/4" />
          <Skeleton className="mx-auto mt-2 h-3 w-full" />
          <Skeleton className="mx-auto mt-3 h-5 w-16" />
          <Skeleton className="mt-3 h-9 w-full rounded-full" />
        </div>
      );
    case "mini":
      return (
        <div className={`flex flex-wrap items-center gap-3 rounded-2xl border border-border bg-card p-2.5 sm:flex-nowrap ${compactDesktop ? "lg:flex-wrap" : ""}`}>
          <Skeleton className={`aspect-[4/3] w-full shrink-0 rounded-xl sm:aspect-auto sm:h-16 sm:w-16 ${compactDesktop ? "lg:aspect-[4/3] lg:h-auto lg:w-full" : ""}`} />
          <div className="min-w-0 flex-1 space-y-2">
            <Skeleton className="h-4 w-2/3" />
            <Skeleton className="h-3 w-full" />
            <Skeleton className="h-4 w-16" />
          </div>
          <Skeleton className="h-9 w-9 shrink-0 rounded-full" />
        </div>
      );
    case "classic":
    default:
      return (
        <div className="overflow-hidden rounded-3xl border border-border bg-card">
          <Skeleton className="aspect-[4/3] rounded-none border-0" />
          <div className="space-y-3 p-3 sm:p-5">
            <Skeleton className="h-4 w-3/4" />
            <Skeleton className="h-3 w-full" />
            <Skeleton className="h-3 w-2/3" />
            <div className="flex items-center justify-between pt-2">
              <Skeleton className="h-6 w-20" />
              <Skeleton className="h-11 w-11 rounded-full" />
            </div>
          </div>
        </div>
      );
  }
}

/* ================================================================== */
/* Shared card helpers                                                 */
/* ================================================================== */

const DEFAULT_DESC = "Prepared fresh with signature ingredients.";

function getPricing(p: DisplayProduct) {
  const hasDiscount =
    p.discountedPrice != null && p.discountedPrice > 0 && p.discountedPrice < p.price;
  const currentPrice = hasDiscount ? p.discountedPrice! : p.price;
  const unavailable = Boolean(p.outOfStock);
  return { hasDiscount, currentPrice, unavailable };
}

function getProductScore(product: DisplayProduct) {
  const ratingScore = Math.max(0, Math.min(5, Number(product.rating) || 0)) * 8;
  const tagScore = product.tag && product.tag.toUpperCase() !== "OFFER" ? 24 : 0;
  const discountPercent =
    product.discountedPrice != null && product.discountedPrice < product.price && product.price > 0
      ? ((product.price - product.discountedPrice) / product.price) * 30
      : 0;
  const stockScore =
    product.stock == null ? 5 : product.stock > 0 ? Math.min(5, product.stock / 10) : -35;

  return (
    (product.isFeatured ? 100 : 0) +
    ratingScore +
    tagScore +
    Math.min(30, discountPercent) +
    stockScore -
    (product.outOfStock ? 150 : 0)
  );
}

function getProductBadge(product: DisplayProduct) {
  if (product.outOfStock) return "Out of stock";
  if (
    product.discountedPrice != null &&
    product.discountedPrice > 0 &&
    product.discountedPrice < product.price
  ) {
    const discount = Math.round(
      ((product.price - product.discountedPrice) / product.price) * 100,
    );
    return `${discount}% off`;
  }
  if (product.isFeatured) return "Featured";
  if (product.tag && product.tag.toUpperCase() !== "OFFER") return product.tag;
  if (product.rating >= 4.8) return "Top rated";
  return null;
}

function SeoMeta({
  p,
  currentPrice,
  unavailable,
}: {
  p: DisplayProduct;
  currentPrice: number;
  unavailable: boolean;
}) {
  return (
    <>
      <meta itemProp="sku" content={p.id} />
      <div itemProp="offers" itemScope itemType="https://schema.org/Offer" className="hidden">
        <meta itemProp="price" content={String(currentPrice)} />
        <meta itemProp="priceCurrency" content={META_CURRENCY} />
        <link
          itemProp="availability"
          href={`https://schema.org/${unavailable ? "OutOfStock" : "InStock"}`}
        />
      </div>
    </>
  );
}

/**
 * Image area. The parent MUST be `relative` with a definite size
 * (aspect ratio, fixed w/h, or stretched flex/absolute). The image fills it
 * with absolute positioning so it can never collapse or overflow.
 */
function ImageBox({
  className = "",
  onClick,
  children,
}: {
  className?: string;
  onClick?: () => void;
  children?: ReactNode;
}) {
  return (
    <div
      onClick={onClick}
      className={`relative overflow-hidden bg-gradient-to-br from-surface to-card ${className}`}
    >
      {children}
    </div>
  );
}

function ProductImage({ p, unavailable }: { p: DisplayProduct; unavailable: boolean }) {
  if (!p.src) {
    return (
      <div className="absolute inset-0 z-10 grid place-items-center">
        <Utensils className="h-10 w-10 text-muted-foreground/40" />
      </div>
    );
  }
  return (
    <img
      src={p.src}
      alt={p.name}
      itemProp="image"
      loading="lazy"
      decoding="async"
      className={`absolute inset-0 z-10 h-full w-full object-cover transition-transform duration-500 ${
        unavailable ? "opacity-55 grayscale" : "group-hover:scale-105"
      }`}
    />
  );
}

function StatusBadge({
  unavailable,
  product,
  className = "",
}: {
  unavailable: boolean;
  product: DisplayProduct;
  className?: string;
}) {
  const label = getProductBadge(product);
  if (!label) return null;
  const isUrgent = unavailable || label.endsWith("% off");
  return (
    <span
      className={`z-30 inline-flex max-w-[70%] items-center gap-1 rounded-full px-2.5 py-1 text-[10px] font-bold tracking-wide uppercase shadow-glow backdrop-blur ${
        isUrgent
          ? "bg-primary text-primary-foreground"
          : "border border-white/30 bg-background/85 text-foreground"
      } ${className}`}
      title={label}
    >
      {label}
    </span>
  );
}

function RatingChip({
  rating,
  className = "",
}: {
  rating: DisplayProduct["rating"];
  className?: string;
}) {
  return (
    <div
      className={`z-30 flex items-center gap-1 rounded-full bg-background/80 px-2 py-1 text-xs font-medium backdrop-blur ${className}`}
    >
      <Star className="h-3 w-3 fill-primary text-primary" />
      {rating}
    </div>
  );
}

function Price({
  p,
  currentPrice,
  hasDiscount,
  size = "md",
  onImage = false,
}: {
  p: DisplayProduct;
  currentPrice: number;
  hasDiscount: boolean;
  size?: "sm" | "md" | "lg";
  onImage?: boolean;
}) {
  const main = size === "lg" ? "text-2xl" : size === "sm" ? "text-sm" : "text-lg";
  return (
    <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
      <span
        className={`font-display ${main} font-bold ${onImage ? "text-white" : "text-foreground"}`}
      >
        {p.currency}
        {formatAmount(currentPrice)}
      </span>
      {hasDiscount ? (
        <span
          className={`text-xs line-through ${onImage ? "text-white/70" : "text-muted-foreground"}`}
        >
          {p.currency}
          {formatAmount(p.price)}
        </span>
      ) : null}
    </div>
  );
}

/** Round "+" button (or an "Unavailable" chip). */
function AddButton({
  p,
  onAdd,
  unavailable,
  size = "md",
}: {
  p: DisplayProduct;
  onAdd: () => void;
  unavailable: boolean;
  size?: "sm" | "md";
}) {
  if (unavailable) {
    return (
      <span className="inline-flex h-9 shrink-0 items-center rounded-full border border-primary/30 bg-primary/10 px-3 text-[10px] font-semibold tracking-wide text-primary uppercase">
        Unavailable
      </span>
    );
  }
  const dims = size === "sm" ? "h-9 w-9" : "h-11 w-11";
  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        onAdd();
      }}
      aria-label={`Add ${p.name} to cart`}
      className={`relative z-30 grid ${dims} shrink-0 cursor-pointer place-items-center rounded-full bg-gradient-primary text-primary-foreground shadow-glow transition-transform hover:scale-110 active:scale-90`}
    >
      <Plus className={size === "sm" ? "h-4 w-4" : "h-5 w-5"} />
    </button>
  );
}

/** Full-width pill button used by the tile and round layouts. */
function WideAddButton({
  p,
  onAdd,
  unavailable,
}: {
  p: DisplayProduct;
  onAdd: () => void;
  unavailable: boolean;
}) {
  if (unavailable) {
    return (
      <span className="mt-auto inline-flex h-9 w-full items-center justify-center rounded-full border border-primary/30 bg-primary/10 text-[10px] font-semibold tracking-wide text-primary uppercase">
        Unavailable
      </span>
    );
  }
  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        onAdd();
      }}
      aria-label={`Add ${p.name} to cart`}
      className="mt-auto inline-flex h-9 w-full cursor-pointer items-center justify-center gap-1.5 rounded-full bg-gradient-primary text-xs font-semibold text-primary-foreground shadow-glow transition-transform hover:scale-[1.03] active:scale-95"
    >
      <Plus className="h-3.5 w-3.5" />
      Add
    </button>
  );
}

function motionProps(i: number, unavailable: boolean, lift = true) {
  return {
    initial: { opacity: 0, y: 20 },
    whileInView: { opacity: 1, y: 0 },
    viewport: { once: true, margin: "-40px" },
    transition: { duration: 0.45, delay: Math.min(i, 12) * 0.05 },
    whileHover: unavailable || !lift ? undefined : { y: -6 },
  };
}

const articleAttrs = {
  "data-theme-product-card": true,
  "data-theme-layout-card": true,
  itemScope: true,
  itemType: "https://schema.org/Product",
} as const;

const cardBorder = (unavailable: boolean) =>
  unavailable ? "border-border opacity-90" : "border-border hover:border-primary/50";

/* ================================================================== */
/* 1. Classic — vertical card, 4:3 image on top                        */
/* ================================================================== */

function ClassicCard({ p, i, onAddToCart }: CardProps) {
  const { hasDiscount, currentPrice, unavailable } = getPricing(p);
  return (
    <motion.article
      {...articleAttrs}
      {...motionProps(i, unavailable)}
      className={`group flex h-full flex-col overflow-hidden rounded-3xl border bg-card shadow-sm transition-colors ${cardBorder(unavailable)}`}
    >
      <ImageBox className="aspect-[4/3] cursor-pointer" onClick={onAddToCart}>
        <div className="absolute inset-0 bg-radial-glow opacity-30" />
        <ProductImage p={p} unavailable={unavailable} />
        <StatusBadge
          unavailable={unavailable}
          product={p}
          className="absolute top-3 left-3"
        />
        <RatingChip rating={p.rating} className="absolute top-3 right-3" />
      </ImageBox>

      <div className="flex flex-1 flex-col gap-3 p-3 sm:p-5">
        <div className="min-w-0">
          <h3 itemProp="name" className="line-clamp-2 text-base leading-snug font-bold">
            {p.name}
          </h3>
          <p
            itemProp="description"
            className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-muted-foreground"
          >
            {p.desc || DEFAULT_DESC}
          </p>
        </div>

        <div className="mt-auto flex flex-wrap items-end justify-between gap-2 pt-1 sm:gap-3">
          <div className="min-w-0">
            <p className="mb-0.5 text-[10px] font-medium tracking-wider text-muted-foreground uppercase">
              From
            </p>
            <Price p={p} currentPrice={currentPrice} hasDiscount={hasDiscount} />
          </div>
          <AddButton p={p} onAdd={onAddToCart} unavailable={unavailable} />
        </div>
        <SeoMeta p={p} currentPrice={currentPrice} unavailable={unavailable} />
      </div>
    </motion.article>
  );
}

/* ================================================================== */
/* 2. Horizontal — image left, details right                           */
/* ================================================================== */

function HorizontalCard({ p, i, onAddToCart, compactDesktop }: CardProps) {
  const { hasDiscount, currentPrice, unavailable } = getPricing(p);
  return (
    <motion.article
      {...articleAttrs}
      {...motionProps(i, unavailable)}
      className={`group flex h-full min-h-[8.5rem] flex-col overflow-hidden rounded-3xl border bg-card shadow-sm transition-colors sm:flex-row ${compactDesktop ? "lg:flex-col" : ""} ${cardBorder(unavailable)}`}
    >
      <ImageBox className={`aspect-[4/3] w-full shrink-0 cursor-pointer sm:aspect-auto sm:w-44 ${compactDesktop ? "lg:aspect-[4/3] lg:w-full" : ""}`} onClick={onAddToCart}>
        <ProductImage p={p} unavailable={unavailable} />
        <StatusBadge
          unavailable={unavailable}
          product={p}
          className="absolute top-2 left-2"
        />
      </ImageBox>

      <div className="flex min-w-0 flex-1 flex-col gap-2 p-3 sm:p-4">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <h3 itemProp="name" className="line-clamp-2 text-base leading-snug font-bold">
            {p.name}
          </h3>
          <RatingChip rating={p.rating} className="shrink-0 border border-border" />
        </div>
        <p
          itemProp="description"
          className="line-clamp-2 text-xs leading-relaxed text-muted-foreground"
        >
          {p.desc || DEFAULT_DESC}
        </p>

        <div className="mt-auto flex flex-wrap items-center justify-between gap-2 pt-2 sm:gap-3">
          <Price p={p} currentPrice={currentPrice} hasDiscount={hasDiscount} />
          <AddButton p={p} onAdd={onAddToCart} unavailable={unavailable} size="sm" />
        </div>
        <SeoMeta p={p} currentPrice={currentPrice} unavailable={unavailable} />
      </div>
    </motion.article>
  );
}

/* ================================================================== */
/* 3. Overlay — 4:5 poster, gradient + text on image                   */
/* ================================================================== */

function OverlayCard({ p, i, onAddToCart }: CardProps) {
  const { hasDiscount, currentPrice, unavailable } = getPricing(p);
  return (
    <motion.article
      {...articleAttrs}
      {...motionProps(i, unavailable)}
      onClick={onAddToCart}
      className={`group relative aspect-[4/5] cursor-pointer overflow-hidden rounded-3xl border bg-card shadow-sm transition-colors ${cardBorder(unavailable)}`}
    >
      <ImageBox className="absolute inset-0">
        <ProductImage p={p} unavailable={unavailable} />
      </ImageBox>
      {/* readable-text gradient (always on top of the image) */}
      <div className="gradient-image-overlay pointer-events-none absolute inset-0 z-20 bg-gradient-to-t from-black/90 via-black/35 to-transparent" />

      <StatusBadge
        unavailable={unavailable}
        product={p}
        className="absolute top-3 left-3"
      />
      <RatingChip rating={p.rating} className="absolute top-3 right-3" />

      <div className="absolute inset-x-0 bottom-0 z-30 flex flex-wrap items-end justify-between gap-2 p-3 sm:gap-3 sm:p-4">
        <div className="min-w-0">
          <h3
            itemProp="name"
            className="line-clamp-2 text-base leading-snug font-bold text-white drop-shadow"
          >
            {p.name}
          </h3>
          <p itemProp="description" className="mt-1 line-clamp-1 text-[11px] text-white/80">
            {p.desc || DEFAULT_DESC}
          </p>
          <div className="mt-2">
            <Price p={p} currentPrice={currentPrice} hasDiscount={hasDiscount} onImage />
          </div>
        </div>
        <AddButton p={p} onAdd={onAddToCart} unavailable={unavailable} />
      </div>
      <SeoMeta p={p} currentPrice={currentPrice} unavailable={unavailable} />
    </motion.article>
  );
}

/* ================================================================== */
/* 4. Tile — compact square tile, centered text                        */
/* ================================================================== */

function TileCard({ p, i, onAddToCart }: CardProps) {
  const { hasDiscount, currentPrice, unavailable } = getPricing(p);
  return (
    <motion.article
      {...articleAttrs}
      {...motionProps(i, unavailable)}
      className={`group flex h-full flex-col items-center rounded-3xl border bg-card p-3 text-center shadow-sm transition-colors ${cardBorder(unavailable)}`}
    >
      <ImageBox
        className="aspect-square w-full cursor-pointer rounded-2xl"
        onClick={onAddToCart}
      >
        <ProductImage p={p} unavailable={unavailable} />
        <StatusBadge
          unavailable={unavailable}
          product={p}
          className="absolute top-2 left-2"
        />
      </ImageBox>

      <h3 itemProp="name" className="mt-3 line-clamp-1 w-full text-sm font-bold">
        {p.name}
      </h3>
      <div className="mt-0.5 flex items-center gap-1 text-[11px] text-muted-foreground">
        <Star className="h-3 w-3 fill-primary text-primary" />
        {p.rating}
      </div>
      <meta itemProp="description" content={p.desc || p.name} />

      <div className="mt-2 mb-3">
        <Price p={p} currentPrice={currentPrice} hasDiscount={hasDiscount} size="sm" />
      </div>

      <WideAddButton p={p} onAdd={onAddToCart} unavailable={unavailable} />
      <SeoMeta p={p} currentPrice={currentPrice} unavailable={unavailable} />
    </motion.article>
  );
}

/* ================================================================== */
/* 5. Row — text-first menu row, thumbnail on the right                */
/* ================================================================== */

function RowCard({ p, i, onAddToCart, compactDesktop }: CardProps) {
  const { hasDiscount, currentPrice, unavailable } = getPricing(p);
  return (
    <motion.article
      {...articleAttrs}
      {...motionProps(i, unavailable, false)}
      className={`group flex flex-col-reverse items-stretch gap-3 border-b border-border py-4 sm:flex-row sm:items-center sm:gap-4 ${compactDesktop ? "lg:flex-col-reverse lg:items-stretch lg:gap-3" : ""} ${
        unavailable ? "opacity-80" : ""
      }`}
    >
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <h3 itemProp="name" className="line-clamp-1 text-base font-bold">
            {p.name}
          </h3>
          <StatusBadge
            unavailable={unavailable}
            product={p}
            className="shrink-0"
          />
        </div>
        <p
          itemProp="description"
          className="mt-1 line-clamp-2 text-xs leading-relaxed text-muted-foreground"
        >
          {p.desc || DEFAULT_DESC}
        </p>
        <div className="mt-2 flex flex-wrap items-center gap-3">
          <Price p={p} currentPrice={currentPrice} hasDiscount={hasDiscount} />
          <span className="flex items-center gap-1 text-xs text-muted-foreground">
            <Star className="h-3 w-3 fill-primary text-primary" />
            {p.rating}
          </span>
        </div>
      </div>

      <div className="relative shrink-0">
        <ImageBox
          className={`aspect-square w-full cursor-pointer rounded-2xl sm:aspect-auto sm:h-28 sm:w-28 ${compactDesktop ? "lg:aspect-square lg:h-auto lg:w-full" : ""}`}
          onClick={onAddToCart}
        >
          <ProductImage p={p} unavailable={unavailable} />
        </ImageBox>
        {!unavailable && (
          <div className="absolute -right-2 -bottom-2 z-30">
            <AddButton p={p} onAdd={onAddToCart} unavailable={false} size="sm" />
          </div>
        )}
      </div>
      <SeoMeta p={p} currentPrice={currentPrice} unavailable={unavailable} />
    </motion.article>
  );
}

/* ================================================================== */
/* 6. Minimal — borderless, big square image, clean text               */
/* ================================================================== */

function MinimalCard({ p, i, onAddToCart }: CardProps) {
  const { hasDiscount, currentPrice, unavailable } = getPricing(p);
  return (
    <motion.article
      {...articleAttrs}
      {...motionProps(i, unavailable)}
      className={`group flex h-full flex-col ${unavailable ? "opacity-90" : ""}`}
    >
      <ImageBox
        className="aspect-square w-full cursor-pointer rounded-3xl border border-border"
        onClick={onAddToCart}
      >
        <ProductImage p={p} unavailable={unavailable} />
        <StatusBadge
          unavailable={unavailable}
          product={p}
          className="absolute top-3 left-3"
        />
      </ImageBox>

      <div className="mt-3 flex flex-1 flex-col">
        <div className="flex items-start justify-between gap-2">
          <h3 itemProp="name" className="line-clamp-1 text-sm font-bold sm:text-base">
            {p.name}
          </h3>
          <span className="mt-0.5 flex shrink-0 items-center gap-1 text-xs text-muted-foreground">
            <Star className="h-3 w-3 fill-primary text-primary" />
            {p.rating}
          </span>
        </div>
        <p
          itemProp="description"
          className="mt-1 line-clamp-2 text-xs leading-relaxed text-muted-foreground"
        >
          {p.desc || DEFAULT_DESC}
        </p>
        <div className="mt-auto flex flex-wrap items-center justify-between gap-2 pt-3 sm:gap-3">
          <Price p={p} currentPrice={currentPrice} hasDiscount={hasDiscount} />
          <AddButton p={p} onAdd={onAddToCart} unavailable={unavailable} size="sm" />
        </div>
      </div>
      <SeoMeta p={p} currentPrice={currentPrice} unavailable={unavailable} />
    </motion.article>
  );
}

/* ================================================================== */
/* 7. Glass — 4:5 image with floating frosted info panel               */
/* ================================================================== */

function GlassCard({ p, i, onAddToCart }: CardProps) {
  const { hasDiscount, currentPrice, unavailable } = getPricing(p);
  return (
    <motion.article
      {...articleAttrs}
      {...motionProps(i, unavailable)}
      onClick={onAddToCart}
      className={`group relative aspect-[4/5] cursor-pointer overflow-hidden rounded-3xl border bg-card shadow-sm transition-colors ${cardBorder(unavailable)}`}
    >
      <ImageBox className="absolute inset-0">
        <ProductImage p={p} unavailable={unavailable} />
      </ImageBox>

      <StatusBadge
        unavailable={unavailable}
        product={p}
        className="absolute top-3 left-3"
      />
      <RatingChip rating={p.rating} className="absolute top-3 right-3" />

      <div className="absolute inset-x-3 bottom-3 z-30 rounded-2xl border border-border/60 bg-background/80 p-3.5 backdrop-blur-md">
        <h3 itemProp="name" className="line-clamp-1 text-base font-bold">
          {p.name}
        </h3>
        <p itemProp="description" className="mt-0.5 line-clamp-1 text-xs text-muted-foreground">
          {p.desc || DEFAULT_DESC}
        </p>
        <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 sm:gap-3">
          <Price p={p} currentPrice={currentPrice} hasDiscount={hasDiscount} />
          <AddButton p={p} onAdd={onAddToCart} unavailable={unavailable} size="sm" />
        </div>
      </div>
      <SeoMeta p={p} currentPrice={currentPrice} unavailable={unavailable} />
    </motion.article>
  );
}

/* ================================================================== */
/* 8. Banner — wide hero card, text left / big image right             */
/* ================================================================== */

function BannerCard({ p, i, onAddToCart, compactDesktop }: CardProps) {
  const { hasDiscount, currentPrice, unavailable } = getPricing(p);
  return (
    <motion.article
      {...articleAttrs}
      {...motionProps(i, unavailable)}
      className={`group flex h-full min-h-[12rem] flex-col-reverse overflow-hidden rounded-3xl border bg-gradient-to-br from-card to-surface shadow-sm transition-colors sm:flex-row ${compactDesktop ? "lg:flex-col-reverse" : ""} ${cardBorder(unavailable)}`}
    >
      <div className="flex min-w-0 flex-1 flex-col justify-between gap-4 p-3 sm:p-6">
        <div className="min-w-0">
          <StatusBadge
            unavailable={unavailable}
            product={p}
            className="mb-2 inline-block"
          />
          <h3
            itemProp="name"
            className="line-clamp-2 text-lg leading-tight font-extrabold sm:text-xl"
          >
            {p.name}
          </h3>
          <p
            itemProp="description"
            className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-muted-foreground sm:text-sm"
          >
            {p.desc || DEFAULT_DESC}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <Price p={p} currentPrice={currentPrice} hasDiscount={hasDiscount} size="lg" />
          {unavailable ? (
            <span className="inline-flex h-10 items-center rounded-full border border-primary/30 bg-primary/10 px-4 text-[11px] font-semibold tracking-wide text-primary uppercase">
              Unavailable
            </span>
          ) : (
            <button
              type="button"
              onClick={onAddToCart}
              aria-label={`Order ${p.name}`}
              className="inline-flex h-10 cursor-pointer items-center gap-1 rounded-full bg-gradient-primary px-3 text-xs font-semibold text-primary-foreground shadow-glow transition-transform hover:scale-105 active:scale-95 sm:gap-2 sm:px-5 sm:text-sm"
            >
              <ShoppingBag className="h-4 w-4" />
              Order now
            </button>
          )}
        </div>
        <SeoMeta p={p} currentPrice={currentPrice} unavailable={unavailable} />
      </div>

      <ImageBox
        className={`m-3 mb-0 aspect-[4/3] shrink-0 cursor-pointer rounded-2xl sm:mb-3 sm:aspect-auto sm:w-[45%] ${compactDesktop ? "lg:mb-0 lg:aspect-[4/3] lg:w-auto" : ""}`}
        onClick={onAddToCart}
      >
        <ProductImage p={p} unavailable={unavailable} />
        <RatingChip rating={p.rating} className="absolute top-2 right-2" />
      </ImageBox>
    </motion.article>
  );
}

/* ================================================================== */
/* 9. Round — circular image overlapping the card top                  */
/* ================================================================== */

function RoundCard({ p, i, onAddToCart }: CardProps) {
  const { hasDiscount, currentPrice, unavailable } = getPricing(p);
  return (
    <motion.article
      {...articleAttrs}
      {...motionProps(i, unavailable)}
      className={`group relative flex h-full flex-col items-center rounded-3xl border bg-card px-3 pt-20 pb-4 text-center shadow-sm transition-colors sm:pt-24 ${cardBorder(unavailable)}`}
    >
      <div className="absolute -top-10 left-1/2 -translate-x-1/2">
        <ImageBox
          className="h-28 w-28 cursor-pointer rounded-full border-4 border-background shadow-lg sm:h-32 sm:w-32"
          onClick={onAddToCart}
        >
          <ProductImage p={p} unavailable={unavailable} />
        </ImageBox>
      </div>
      <StatusBadge
        unavailable={unavailable}
        product={p}
        className="absolute top-3 left-3"
      />

      <h3 itemProp="name" className="line-clamp-1 w-full text-sm font-bold sm:text-base">
        {p.name}
      </h3>
      <p
        itemProp="description"
        className="mt-1 line-clamp-2 w-full text-xs leading-relaxed text-muted-foreground"
      >
        {p.desc || DEFAULT_DESC}
      </p>
      <div className="mt-2 flex items-center gap-1 text-[11px] text-muted-foreground">
        <Star className="h-3 w-3 fill-primary text-primary" />
        {p.rating}
      </div>
      <div className="mt-1.5 mb-3">
        <Price p={p} currentPrice={currentPrice} hasDiscount={hasDiscount} />
      </div>

      <WideAddButton p={p} onAdd={onAddToCart} unavailable={unavailable} />
      <SeoMeta p={p} currentPrice={currentPrice} unavailable={unavailable} />
    </motion.article>
  );
}

/* ================================================================== */
/* 10. Mini — dense one-line item with small thumbnail                 */
/* ================================================================== */

function MiniCard({ p, i, onAddToCart, compactDesktop }: CardProps) {
  const { hasDiscount, currentPrice, unavailable } = getPricing(p);
  return (
    <motion.article
      {...articleAttrs}
      {...motionProps(i, unavailable, false)}
      className={`group flex flex-wrap items-center gap-3 rounded-2xl border bg-card p-2.5 pr-3 shadow-sm transition-colors sm:flex-nowrap ${compactDesktop ? "lg:flex-wrap" : ""} ${cardBorder(unavailable)}`}
    >
      <ImageBox className={`aspect-[4/3] w-full shrink-0 cursor-pointer rounded-xl sm:aspect-auto sm:h-16 sm:w-16 ${compactDesktop ? "lg:aspect-[4/3] lg:h-auto lg:w-full" : ""}`} onClick={onAddToCart}>
        <ProductImage p={p} unavailable={unavailable} />
      </ImageBox>

      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-1.5">
          <h3 itemProp="name" className="line-clamp-1 text-sm font-bold">
            {p.name}
          </h3>
          {hasDiscount && !unavailable ? (
            <span className="shrink-0 rounded-full bg-primary px-1.5 py-0.5 text-[9px] font-bold tracking-wide text-primary-foreground uppercase">
              Offer
            </span>
          ) : null}
        </div>
        <p itemProp="description" className="line-clamp-1 text-[11px] text-muted-foreground">
          {p.desc || DEFAULT_DESC}
        </p>
        <div className="mt-0.5">
          <Price p={p} currentPrice={currentPrice} hasDiscount={hasDiscount} size="sm" />
        </div>
      </div>

      <AddButton p={p} onAdd={onAddToCart} unavailable={unavailable} size="sm" />
      <SeoMeta p={p} currentPrice={currentPrice} unavailable={unavailable} />
    </motion.article>
  );
}

/* ================================================================== */
/* Switcher                                                            */
/* ================================================================== */

export function ProductCard({ layout = "classic", ...props }: CardProps) {
  switch (layout) {
    case "horizontal":
      return <HorizontalCard {...props} />;
    case "overlay":
      return <OverlayCard {...props} />;
    case "tile":
      return <TileCard {...props} />;
    case "row":
      return <RowCard {...props} />;
    case "minimal":
      return <MinimalCard {...props} />;
    case "glass":
      return <GlassCard {...props} />;
    case "banner":
      return <BannerCard {...props} />;
    case "round":
      return <RoundCard {...props} />;
    case "mini":
      return <MiniCard {...props} />;
    case "classic":
    default:
      return <ClassicCard {...props} />;
  }
}