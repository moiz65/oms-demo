import { useCallback, useEffect, useMemo, useState } from "react";
import { Tag } from "lucide-react";
import { ProductSection } from "./ProductSection";
import {
  fetchPublicOffers,
  toDisplayProduct,
  type PublicOffer,
} from "@/lib/api";
import { useMenuStore } from "@/store/MenuStore";

const OFFERS_POLL_MS = 20_000;

function offerSubtitle(offer: PublicOffer) {
  if (offer.description?.trim()) return offer.description.trim();
  if (offer.type === "percentage") {
    return `${Number(offer.discountValue || 0)}% off eligible items — auto-applied at checkout.`;
  }
  if (offer.type === "fixed") {
    return `Rs ${Number(offer.discountValue || 0)} off eligible items — auto-applied at checkout.`;
  }
  if (offer.type === "bogo") {
    return `Buy ${offer.buyQty || 1}, get ${offer.getQty || 1} — auto-applied at checkout.`;
  }
  if (offer.type === "freebie") return "Free item when your order meets the minimum.";
  return "Limited-time promotion — order from the products below.";
}

export function OffersMenu() {
  const [offers, setOffers] = useState<PublicOffer[]>([]);
  const [loading, setLoading] = useState(true);
  const loadMenu = useMenuStore((s) => s.loadMenu);
  const menuProducts = useMenuStore((s) => s.products);

  const loadOffers = useCallback(async (showLoading = false) => {
    if (showLoading) setLoading(true);
    try {
      const list = await fetchPublicOffers();
      setOffers(list);
    } catch {
      setOffers([]);
    } finally {
      if (showLoading) setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadMenu();
    loadOffers(true);
    const id = window.setInterval(() => loadOffers(false), OFFERS_POLL_MS);
    return () => window.clearInterval(id);
  }, [loadMenu, loadOffers]);

  const sections = useMemo(() => {
    return offers
      .map((offer) => {
        const fromApi = offer.products || [];
        let products = fromApi.map(toDisplayProduct);
        if (!products.length && Array.isArray(offer.productIds) && offer.productIds.length) {
          const ids = new Set(offer.productIds);
          products = menuProducts.filter((p) => ids.has(p.id)).map(toDisplayProduct);
        }
        return { offer, products };
      })
      .filter((s) => s.products.length > 0 || Boolean(s.offer.title));
  }, [offers, menuProducts]);

  if (!loading && sections.length === 0) return null;

  return (
    <div className="space-y-2 py-6 lg:py-8">
      {loading && sections.length === 0 ? (
        <ProductSection
          title="Offers"
          eyebrow="Promotions"
          subtitle="Loading current offers…"
          products={[]}
          loading
        />
      ) : (
        sections.map(({ offer, products }) => (
          <section key={offer.id} className="pt-2">
            <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
              <div className="rounded-2xl border border-primary/25 bg-primary/5 px-4 py-3 flex items-start gap-3">
                <span className="mt-0.5 grid place-items-center h-8 w-8 rounded-full bg-primary/15 text-primary shrink-0">
                  <Tag className="h-3.5 w-3.5" />
                </span>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="font-bold text-base">{offer.title}</h3>
                    {offer.badgeText ? (
                      <span className="text-[10px] font-semibold tracking-wide uppercase px-2 py-0.5 rounded-full bg-primary text-primary-foreground">
                        {offer.badgeText}
                      </span>
                    ) : null}
                  </div>
                  <p className="text-sm text-muted-foreground mt-0.5">{offerSubtitle(offer)}</p>
                </div>
              </div>
            </div>
            {products.length > 0 ? (
              <ProductSection showHeader={false} products={products} enableDrinks />
            ) : offer.applyScope === "all" ? (
              <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 mt-2 mb-2">
                <p className="text-xs text-muted-foreground">
                  Applies automatically at checkout on eligible items.
                </p>
              </div>
            ) : null}
          </section>
        ))
      )}
    </div>
  );
}
