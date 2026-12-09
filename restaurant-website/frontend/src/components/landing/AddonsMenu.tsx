import { useEffect, useState } from "react";
import { motion } from "motion/react";
import { Check, Plus, ShoppingBag } from "lucide-react";
import { SectionHeader } from "./HotDeals";
import { useMenuStore } from "@/store/MenuStore";
import { useMenuLoading } from "@/hooks/useMenuProducts";
import { useCartStore } from "@/store/CartStore";
import { resolveMediaUrl, type MenuAddon } from "@/lib/api";
import { formatPrice } from "@/lib/formatters";

export function AddonsMenu() {
  const loadMenu = useMenuStore((s) => s.loadMenu);
  const addons = useMenuStore((s) => s.addons);
  const { isLoading, loaded } = useMenuLoading();
  const addItem = useCartStore((s) => s.addItem);
  const [addedId, setAddedId] = useState<string | null>(null);

  useEffect(() => {
    loadMenu();
  }, [loadMenu]);

  const handleAdd = (addon: MenuAddon) => {
    const src = resolveMediaUrl(addon.image);
    addItem({
      productId: `addon:${addon.id}`,
      name: addon.name,
      desc: "Extra / addon",
      price: Number(addon.price || 0),
      currency: "Rs ",
      src,
      quantity: 1,
    });
    setAddedId(addon.id);
    window.setTimeout(() => setAddedId((cur) => (cur === addon.id ? null : cur)), 1400);
  };

  if (loaded && !isLoading && addons.length === 0) return null;

  return (
    <section id="addons" className="theme-section-pad theme-scroll-clear">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <SectionHeader
          eyebrow="Extras"
          title="Add-ons"
          subtitle="Order extras alone, or pick them when customizing a meal."
        />

        {isLoading ? (
          <div className="mt-8 grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-4">
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="aspect-[3/4] animate-pulse rounded-[var(--radius,1rem)] border bg-muted/40" />
            ))}
          </div>
        ) : (
          <div className="mt-8 grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-4">
            {addons.map((addon, i) => {
              const src = resolveMediaUrl(addon.image);
              const price = Number(addon.price || 0);
              const originalPrice = Number(addon.originalPrice || 0);
              const discount =
                originalPrice > price ? Math.round((1 - price / originalPrice) * 100) : 0;
              const added = addedId === addon.id;

              return (
                <motion.div
                  key={addon.id}
                  initial={{ opacity: 0, y: 24 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  whileHover={{ y: -6 }}
                  viewport={{ once: true, margin: "-40px" }}
                  transition={{ duration: 0.35, delay: Math.min(i, 7) * 0.05 }}
                  className="group relative flex flex-col overflow-hidden rounded-[var(--radius,1rem)] border border-border/60 bg-card p-2 shadow-sm transition-[border-color,box-shadow] duration-300 hover:border-primary/50 hover:shadow-xl hover:shadow-primary/10"
                >
                  <div className="relative aspect-square overflow-hidden rounded-[calc(var(--radius,1rem)*0.7)] bg-gradient-to-br from-primary/15 via-muted to-muted">
                    {src ? (
                      <img
                        src={src}
                        alt={addon.name}
                        className="absolute inset-0 h-full w-full object-cover transition-transform duration-500 group-hover:scale-110 motion-reduce:transform-none"
                        loading="lazy"
                      />
                    ) : (
                      <div className="absolute inset-0 grid place-items-center text-primary">
                        <Plus className="h-10 w-10 opacity-40" />
                      </div>
                    )}
                    {discount > 0 ? (
                      <span className="absolute left-2 top-2 rounded-full bg-gradient-primary px-2.5 py-1 text-[11px] font-bold text-primary-foreground shadow-md">
                        {discount}% OFF
                      </span>
                    ) : null}
                  </div>

                  <div className="flex flex-1 flex-col gap-3 px-1.5 pb-1.5 pt-3">
                    <div>
                      <h3 className="line-clamp-2 text-sm font-semibold leading-snug sm:text-base">
                        {addon.name}
                      </h3>
                      <div className="mt-1.5 flex flex-wrap items-baseline gap-x-2">
                        <span className="text-base font-bold text-foreground sm:text-lg">
                          {formatPrice(addon.price)}
                        </span>
                        {discount > 0 && addon.originalPrice != null ? (
                          <span className="text-xs text-muted-foreground line-through">
                            {formatPrice(addon.originalPrice)}
                          </span>
                        ) : null}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleAdd(addon)}
                      aria-label={`Add ${addon.name} to cart`}
                      className="mt-auto inline-flex w-full items-center justify-center gap-2 rounded-full bg-gradient-primary px-3 py-2.5 text-sm font-semibold text-primary-foreground transition hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring active:scale-95"
                    >
                      {added ? (
                        <>
                          <Check className="h-4 w-4" /> Added
                        </>
                      ) : (
                        <>
                          <ShoppingBag className="h-4 w-4" /> Add
                          <span className="hidden sm:inline">to cart</span>
                        </>
                      )}
                    </button>
                  </div>
                </motion.div>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}