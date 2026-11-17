import { motion, AnimatePresence } from "motion/react";
import { Plus, Star, Minus, X, ShoppingBag, Utensils, Tag } from "lucide-react";
import { SectionHeader } from "./HotDeals";
import { Skeleton } from "../ui/skeleton";
import { useState } from "react";
import { useCartStore } from "../../store/CartStore";
import { useMenuStore } from "@/store/MenuStore";
import { resolveMediaUrl, type DisplayProduct, type MenuAddon, type MenuDrink, type ProductVariation } from "@/lib/api";
import { formatAmount, formatPrice } from "@/lib/formatters";
import { META_CURRENCY, trackViewContent } from "@/lib/metaPixel";

type ProductSectionProps = {
  title?: string;
  eyebrow?: string;
  subtitle?: string;
  products: DisplayProduct[];
  loading?: boolean;
  emptyMessage?: string;
  showHeader?: boolean;
  /** Optional drink picker in the product modal (offers). */
  enableDrinks?: boolean;
};

export function ProductSection({
  title = "Popular Items",
  eyebrow = "Featured",
  subtitle = "Hand-picked favorites trending this week.",
  products,
  loading = false,
  emptyMessage = "No items available right now.",
  showHeader = true,
  enableDrinks = false,
}: ProductSectionProps) {
  const [selectedProduct, setSelectedProduct] = useState<DisplayProduct | null>(null);
  const [quantity, setQuantity] = useState(1);
  const [specialInstructions, setSpecialInstructions] = useState("");
  const [selectedAddons, setSelectedAddons] = useState<string[]>([]);
  const [selectedVariationId, setSelectedVariationId] = useState("");
  const [selectedDrinkId, setSelectedDrinkId] = useState("");
  const [showSuccess, setShowSuccess] = useState(false);
  const { addItem } = useCartStore();
  const menuDrinks = useMenuStore((s) => s.drinks);

  const availableAddons: MenuAddon[] = selectedProduct?.addons || [];
  const variations: ProductVariation[] = Array.isArray(selectedProduct?.variations)
    ? selectedProduct!.variations!
    : [];
  const selectedVariation =
    variations.find((v) => v.id === selectedVariationId) || variations[0] || null;
  const drinkOptions: MenuDrink[] = enableDrinks
    ? [...menuDrinks]
        .filter((d) => d.status !== "inactive")
        .sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0))
    : [];
  const selectedDrink = drinkOptions.find((d) => d.id === selectedDrinkId) || null;

  const openPopup = (product: DisplayProduct) => {
    setSelectedProduct(product);
    setQuantity(1);
    setSpecialInstructions("");
    setSelectedAddons([]);
    setSelectedVariationId(product.variations?.[0]?.id || "");
    setSelectedDrinkId("");
    setShowSuccess(false);
    document.body.style.overflow = "hidden";
    const viewPrice =
      product.discountedPrice != null && Number(product.discountedPrice) > 0
        ? Number(product.discountedPrice)
        : Number(product.price) || 0;
    trackViewContent({
      id: product.id,
      name: product.name,
      value: viewPrice,
      currency: "PKR",
    });
  };

  const closePopup = () => {
    setSelectedProduct(null);
    document.body.style.overflow = "auto";
  };

  const toggleAddon = (addonId: string) => {
    setSelectedAddons((prev) =>
      prev.includes(addonId) ? prev.filter((id) => id !== addonId) : [...prev, addonId]
    );
  };

  const getUnitPrice = () => {
    if (!selectedProduct) return 0;
    let basePrice = selectedProduct.price;
    let salePrice = selectedProduct.discountedPrice;
    if (selectedVariation) {
      basePrice = Number(selectedVariation.price || 0);
      const varSale = selectedVariation.discountedPrice;
      salePrice =
        varSale != null && Number(varSale) > 0 && Number(varSale) < basePrice
          ? Number(varSale)
          : undefined;
    }
    const hasDiscount =
      salePrice != null && salePrice > 0 && salePrice < basePrice;
    const unitBase = hasDiscount ? salePrice! : basePrice;
    const addonsTotal = availableAddons
      .filter((a) => selectedAddons.includes(a.id))
      .reduce((sum, a) => sum + a.price, 0);
    const drinkPrice = selectedDrink ? Number(selectedDrink.price || 0) : 0;
    return unitBase + addonsTotal + drinkPrice;
  };

  const getOriginalTotalPrice = () => {
    if (!selectedProduct) return 0;
    const basePrice = selectedVariation
      ? Number(selectedVariation.price || 0)
      : selectedProduct.price;
    const addonsTotal = availableAddons
      .filter((a) => selectedAddons.includes(a.id))
      .reduce((sum, a) => sum + a.price, 0);
    const drinkPrice = selectedDrink ? Number(selectedDrink.price || 0) : 0;
    return (basePrice + addonsTotal + drinkPrice) * quantity;
  };

  const getTotalPrice = () => getUnitPrice() * quantity;

  const handleAddToCart = () => {
    if (!selectedProduct || selectedProduct.outOfStock) return;

    const chosen = availableAddons.filter((a) => selectedAddons.includes(a.id));
    const addonNames = chosen.map((a) => a.name);
    const drinkNote = selectedDrink ? `Drink: ${selectedDrink.name}` : null;
    const variationNote = selectedVariation ? `Size: ${selectedVariation.name}` : null;
    const notes = [specialInstructions.trim(), variationNote, drinkNote].filter(Boolean).join(" · ");

    const displayName = selectedVariation
      ? `${selectedProduct.name} (${selectedVariation.name})`
      : selectedProduct.name;

    addItem({
      productId: selectedProduct.id,
      name: selectedDrink ? `${displayName} + ${selectedDrink.name}` : displayName,
      desc: selectedProduct.desc,
      price: getUnitPrice(),
      currency: selectedProduct.currency,
      src: selectedProduct.src,
      addons: addonNames,
      selectedAddons: chosen,
      specialInstructions: notes || undefined,
      quantity,
    });

    setShowSuccess(true);
    setTimeout(() => closePopup(), 1200);
  };

  return (
    <>
      <section className={showHeader ? "theme-section-pad" : "py-4 lg:py-6"}>
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          {showHeader && <SectionHeader eyebrow={eyebrow} title={title} subtitle={subtitle} />}
          <div className={`${showHeader ? "mt-12" : "mt-6"} grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5 sm:gap-6`}>
            {loading
              ? Array.from({ length: 4 }).map((_, i) => <ProductSkeleton key={i} />)
              : products.length === 0
                ? (
                  emptyMessage ? (
                    <p className="col-span-full text-center text-muted-foreground py-12">{emptyMessage}</p>
                  ) : null
                )
                : products.map((p, i) => (
                    <ProductCard key={p.id} p={p} i={i} onAddToCart={() => openPopup(p)} />
                  ))}
          </div>
        </div>
      </section>

      <AnimatePresence>
        {selectedProduct && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm"
            onClick={closePopup}
          >
            <motion.div
              initial={{ scale: 0.9, opacity: 0, y: 20 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.9, opacity: 0, y: 20 }}
              transition={{ type: "spring", damping: 25, stiffness: 300 }}
              className="relative bg-card rounded-3xl max-w-4xl w-full max-h-[90vh] overflow-y-auto border border-border shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <button
                onClick={closePopup}
                className="absolute top-4 right-4 z-10 h-10 w-10 rounded-full bg-background/80 backdrop-blur border border-border flex items-center justify-center hover:bg-primary hover:text-primary-foreground transition-colors cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>

              <div className="grid md:grid-cols-2 gap-6 p-6">
                <div className="relative aspect-square rounded-2xl overflow-hidden bg-gradient-to-br from-surface to-card border border-border">
                  {selectedProduct.src ? (
                    <img
                      src={selectedProduct.src}
                      alt={selectedProduct.name}
                      className={`h-full w-full object-cover ${selectedProduct.outOfStock ? "opacity-60 grayscale" : ""}`}
                    />
                  ) : null}
                  {selectedProduct.outOfStock ? (
                    <span className="absolute top-3 left-3 rounded-full bg-primary px-3 py-1 text-[11px] font-bold uppercase tracking-wide text-primary-foreground shadow-glow">
                      Out of stock
                    </span>
                  ) : null}
                </div>

                <div className="flex flex-col gap-4">
                  <div>
                    <h2 className="text-2xl font-bold">{selectedProduct.name}</h2>
                    <p className="text-sm text-muted-foreground mt-1">{selectedProduct.desc}</p>
                  </div>

                  <div className="flex items-center gap-3">
                    <span className="text-2xl font-bold text-primary">
                      {selectedProduct.currency}
                      {formatAmount(getTotalPrice())}
                    </span>
                    {((selectedVariation
                      ? selectedVariation.discountedPrice != null &&
                        Number(selectedVariation.discountedPrice) > 0 &&
                        Number(selectedVariation.discountedPrice) < Number(selectedVariation.price)
                      : selectedProduct.discountedPrice != null &&
                        selectedProduct.discountedPrice > 0 &&
                        selectedProduct.discountedPrice < selectedProduct.price)) && (
                        <span className="text-sm font-semibold text-primary line-through decoration-primary/80 decoration-2">
                          {selectedProduct.currency}
                          {formatAmount(getOriginalTotalPrice())}
                        </span>
                      )}
                  </div>

                  {variations.length > 0 && (
                    <div className="border-t border-border pt-4">
                      <h3 className="text-sm font-semibold mb-3">Choose size</h3>
                      <div className="space-y-2">
                        {variations.map((v) => {
                          const checked =
                            (selectedVariationId || variations[0]?.id) === v.id;
                          const sale =
                            v.discountedPrice != null &&
                            Number(v.discountedPrice) > 0 &&
                            Number(v.discountedPrice) < Number(v.price)
                              ? Number(v.discountedPrice)
                              : null;
                          return (
                            <label
                              key={v.id}
                              className="flex items-center justify-between p-3 rounded-xl border border-border hover:border-primary/50 cursor-pointer transition-colors"
                            >
                              <div className="flex items-center gap-3">
                                <input
                                  type="radio"
                                  name="product-variation"
                                  checked={checked}
                                  onChange={() => setSelectedVariationId(v.id)}
                                  className="h-4 w-4 border-border text-primary focus:ring-primary cursor-pointer"
                                />
                                <span className="text-sm font-medium">{v.name}</span>
                              </div>
                              <span className="text-sm font-medium tabular-nums">
                                {sale != null ? (
                                  <>
                                    <span className="text-muted-foreground line-through mr-1.5">
                                      {selectedProduct.currency}
                                      {formatAmount(v.price)}
                                    </span>
                                    {selectedProduct.currency}
                                    {formatAmount(sale)}
                                  </>
                                ) : (
                                  <>
                                    {selectedProduct.currency}
                                    {formatAmount(v.price)}
                                  </>
                                )}
                              </span>
                            </label>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {drinkOptions.length > 0 && (
                    <div className="border-t border-border pt-4">
                      <h3 className="text-sm font-semibold mb-2">Add a drink</h3>
                      <p className="text-xs text-muted-foreground mb-2">
                        Optional — pick one to add with this item.
                      </p>
                      <select
                        value={selectedDrinkId}
                        onChange={(e) => setSelectedDrinkId(e.target.value)}
                        className="w-full px-3 py-2.5 rounded-xl border border-border bg-surface text-sm focus:outline-none focus:border-primary"
                      >
                        <option value="">No drink</option>
                        {drinkOptions.map((d) => (
                          <option key={d.id} value={d.id}>
                            {d.name} — {selectedProduct.currency}
                            {formatAmount(d.price || 0)}
                          </option>
                        ))}
                      </select>
                      {selectedDrink?.image ? (
                        <div className="mt-2 flex items-center gap-2 text-xs text-muted-foreground">
                          <img
                            src={resolveMediaUrl(selectedDrink.image)}
                            alt=""
                            className="h-8 w-8 rounded-lg object-cover"
                          />
                          {selectedDrink.name}
                        </div>
                      ) : null}
                    </div>
                  )}

                  {availableAddons.length > 0 && (
                    <div className="border-t border-border pt-4">
                      <h3 className="text-sm font-semibold mb-3">Add-ons</h3>
                      <div className="space-y-2">
                        {availableAddons.map((addon) => (
                          <label
                            key={addon.id}
                            className="flex items-center justify-between p-3 rounded-xl border border-border hover:border-primary/50 cursor-pointer transition-colors"
                          >
                            <div className="flex items-center gap-3">
                              <input
                                type="checkbox"
                                checked={selectedAddons.includes(addon.id)}
                                onChange={() => toggleAddon(addon.id)}
                                className="h-4 w-4 rounded border-border text-primary focus:ring-primary cursor-pointer"
                              />
                              <span className="text-sm">{addon.name}</span>
                            </div>
                            <span className="text-sm font-medium tabular-nums">
                              {addon.originalPrice != null &&
                              Number(addon.originalPrice) > Number(addon.price) ? (
                                <>
                                  <span className="text-muted-foreground line-through mr-1.5">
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
                      </div>
                    </div>
                  )}

                  <div className="border-t border-border pt-4">
                    <h3 className="text-sm font-semibold mb-2">Special Instructions</h3>
                    <textarea
                      value={specialInstructions}
                      onChange={(e) => setSpecialInstructions(e.target.value)}
                      placeholder="Add any special requests..."
                      className="w-full px-3 py-2 rounded-xl border border-border bg-surface text-sm focus:outline-none focus:border-primary transition-colors resize-none"
                      rows={2}
                    />
                  </div>

                  <div className="border-t border-border pt-4 mt-auto">
                    {selectedProduct.outOfStock ? (
                      <div className="rounded-2xl border border-primary/30 bg-primary/10 px-4 py-3 text-center text-sm font-medium text-primary">
                        This item is out of stock and cannot be added to the cart.
                      </div>
                    ) : (
                      <div className="flex items-center gap-4">
                        <div className="flex items-center gap-2 bg-surface rounded-full border border-border p-1">
                          <button
                            onClick={() => setQuantity(Math.max(1, quantity - 1))}
                            className="h-8 w-8 rounded-full hover:bg-primary/10 flex items-center justify-center transition-colors cursor-pointer"
                          >
                            <Minus className="h-3 w-3" />
                          </button>
                          <span className="w-8 text-center font-medium text-sm">{quantity}</span>
                          <button
                            onClick={() => setQuantity(quantity + 1)}
                            className="h-8 w-8 rounded-full hover:bg-primary/10 flex items-center justify-center transition-colors cursor-pointer"
                          >
                            <Plus className="h-3 w-3" />
                          </button>
                        </div>

                        <button
                          onClick={handleAddToCart}
                          className="flex-1 inline-flex items-center justify-center gap-2 h-12 px-6 rounded-full bg-gradient-primary text-primary-foreground font-medium shadow-glow hover:scale-[1.02] active:scale-[0.98] transition-all cursor-pointer"
                        >
                          <ShoppingBag className="h-4 w-4" />
                          Add to Cart — {selectedProduct.currency}
                          {formatAmount(getTotalPrice())}
                        </button>
                      </div>
                    )}
                  </div>

                  <AnimatePresence>
                    {showSuccess && (
                      <motion.div
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: 10 }}
                        className="absolute bottom-24 left-1/2 -translate-x-1/2 bg-gradient-primary text-primary-foreground px-6 py-3 rounded-full shadow-lg font-medium text-sm"
                      >
                        Added to cart!
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}

function ProductCard({
  p,
  i,
  onAddToCart,
}: {
  p: DisplayProduct;
  i: number;
  onAddToCart: () => void;
}) {
  const hasDiscount = p.discountedPrice != null && p.discountedPrice > 0 && p.discountedPrice < p.price;
  const currentPrice = hasDiscount ? p.discountedPrice! : p.price;
  const unavailable = Boolean(p.outOfStock);

  return (
    <motion.article
      itemScope
      itemType="https://schema.org/Product"
      initial={{ opacity: 0, y: 20 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-40px" }}
      transition={{ duration: 0.45, delay: i * 0.05 }}
      whileHover={unavailable ? undefined : { y: -6 }}
      className={`group flex h-full flex-col overflow-hidden rounded-3xl border bg-card shadow-sm transition-colors ${
        unavailable
          ? "border-border opacity-90"
          : "border-border hover:border-primary/50"
      }`}
    >
      <div
        className="relative aspect-[4/3] grid cursor-pointer place-items-center overflow-hidden bg-gradient-to-br from-surface to-card"
        onClick={onAddToCart}
      >
        <div className="absolute inset-0 bg-radial-glow opacity-30" />
        {p.src ? (
          <img
            src={p.src}
            alt={p.name}
            itemProp="image"
            className={`relative z-10 h-full w-full object-cover transition-transform duration-500 ${
              unavailable ? "opacity-55 grayscale" : "group-hover:scale-105"
            }`}
          />
        ) : (
          <Utensils className="relative z-10 h-12 w-12 text-muted-foreground/40" />
        )}

        {unavailable ? (
          <span className="absolute top-3 left-3 z-20 rounded-full bg-primary px-2.5 py-1 text-[10px] font-bold tracking-wide text-primary-foreground uppercase shadow-glow">
            Out of stock
          </span>
        ) : hasDiscount ? (
          <span className="absolute top-3 left-3 z-20 rounded-full bg-primary px-2.5 py-1 text-[10px] font-bold tracking-wide text-primary-foreground uppercase shadow-glow">
            Offer
          </span>
        ) : null}

        <div className="absolute top-3 right-3 z-20 flex items-center gap-1 rounded-full bg-background/80 px-2 py-1 text-xs font-medium backdrop-blur">
          <Star className="h-3 w-3 fill-primary text-primary" />
          {p.rating}
        </div>
      </div>

      <div className="flex flex-1 flex-col gap-3 p-4 sm:p-5">
        <div className="min-w-0">
          <h3
            itemProp="name"
            className="line-clamp-2 text-base leading-snug font-bold"
          >
            {p.name}
          </h3>
          <p
            itemProp="description"
            className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-muted-foreground"
          >
            {p.desc || "Prepared fresh with signature ingredients."}
          </p>
          <meta itemProp="sku" content={p.id} />
        </div>

        <div className="mt-auto flex items-end justify-between gap-3 pt-1">
          <div className="min-w-0">
            <p className="mb-0.5 text-[10px] font-medium tracking-wider text-muted-foreground uppercase">
              From
            </p>
            <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
              <span className="font-display text-lg font-bold text-foreground">
                {p.currency}
                {formatAmount(currentPrice)}
              </span>
              {hasDiscount ? (
                <span className="text-xs text-muted-foreground line-through">
                  {p.currency}
                  {formatAmount(p.price)}
                </span>
              ) : null}
            </div>
            <div itemProp="offers" itemScope itemType="https://schema.org/Offer">
              <meta itemProp="price" content={String(currentPrice)} />
              <meta itemProp="priceCurrency" content={META_CURRENCY} />
              <link
                itemProp="availability"
                href={`https://schema.org/${unavailable ? "OutOfStock" : "InStock"}`}
              />
            </div>
          </div>

          {unavailable ? (
            <span className="inline-flex h-11 shrink-0 items-center rounded-full border border-primary/30 bg-primary/10 px-3 text-[11px] font-semibold tracking-wide text-primary uppercase">
              Unavailable
            </span>
          ) : (
            <button
              type="button"
              onClick={onAddToCart}
              aria-label={`Add ${p.name} to cart`}
              className="grid h-11 w-11 shrink-0 cursor-pointer place-items-center rounded-full bg-gradient-primary text-primary-foreground shadow-glow transition-transform hover:scale-110 active:scale-90"
            >
              <Plus className="h-5 w-5" />
            </button>
          )}
        </div>
      </div>
    </motion.article>
  );
}

function ProductSkeleton() {
  return (
    <div className="rounded-3xl bg-card border border-border overflow-hidden">
      <Skeleton className="aspect-[4/3] rounded-none border-0" />
      <div className="p-5 space-y-3">
        <Skeleton className="h-4 w-3/4" />
        <Skeleton className="h-3 w-full" />
        <Skeleton className="h-3 w-2/3" />
        <div className="flex justify-between items-center pt-2">
          <Skeleton className="h-6 w-20" />
          <Skeleton className="h-11 w-11 rounded-full" />
        </div>
      </div>
    </div>
  );
}
