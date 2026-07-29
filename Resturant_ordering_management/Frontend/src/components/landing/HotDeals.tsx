import { useCallback, useEffect, useState } from "react";
import { motion, AnimatePresence } from "motion/react";
import { Percent, ShoppingBag, Tag, Timer, Check, X } from "lucide-react";
import { fetchPublicDeals, resolveMediaUrl, type MenuAddon, type PublicDeal } from "@/lib/api";
import { useCartStore } from "@/store/CartStore";
import { useMenuStore } from "@/store/MenuStore";

const DEALS_POLL_MS = 20_000;

function formatCountdown(ms: number) {
  if (ms <= 0) return "Ended";
  const totalSec = Math.floor(ms / 1000);
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  const pad = (n: number) => String(n).padStart(2, "0");
  if (h > 0) return `${h}h ${pad(m)}m ${pad(s)}s`;
  return `${pad(m)}m ${pad(s)}s`;
}

function pad(n: number) {
  return String(n).padStart(2, "0");
}

function currentTimeOfDay(date: Date) {
  return `${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
}

function normalizeTime(value?: string | null) {
  if (!value) return null;
  const str = String(value).trim();
  if (/^\d{2}:\d{2}$/.test(str)) return `${str}:00`;
  if (/^\d{2}:\d{2}:\d{2}/.test(str)) return str.slice(0, 8);
  return null;
}

/** Client-side mirror of backend schedule so cards hide immediately when the window ends. */
export function isDealLiveNow(deal: PublicDeal, nowMs = Date.now()) {
  const now = new Date(nowMs);
  if (deal.startAt && nowMs < new Date(deal.startAt).getTime()) return false;
  if (deal.endAt && nowMs > new Date(deal.endAt).getTime()) return false;

  const days = deal.daysOfWeek;
  if (Array.isArray(days) && days.length > 0 && !days.map(Number).includes(now.getDay())) {
    return false;
  }

  const t = currentTimeOfDay(now);
  const start = normalizeTime(deal.dailyStartTime);
  const end = normalizeTime(deal.dailyEndTime);
  if (start && end) {
    if (start <= end) {
      if (t < start || t > end) return false;
    } else if (t < start && t > end) {
      return false;
    }
  } else if (start && t < start) {
    return false;
  } else if (end && t > end) {
    return false;
  }
  return true;
}

function DealCard({
  deal,
  now,
  onAdd,
  justAdded,
}: {
  deal: PublicDeal;
  now: number;
  onAdd: (deal: PublicDeal) => void;
  justAdded: boolean;
}) {
  const endMs = deal.endAt ? new Date(deal.endAt).getTime() : null;
  const remaining = endMs != null ? endMs - now : null;
  const showTimer = deal.showCountdown && remaining != null && remaining > 0;
  const code = deal.couponCode || null;
  const badge =
    deal.badgeText ||
    (deal.discountValue != null
      ? deal.discountType === "fixed"
        ? `Rs ${deal.discountValue} OFF`
        : `${deal.discountValue}% OFF`
      : deal.offerTitle || "Special Deal");
  const items = deal.items || [];
  const hasPrice = deal.price != null && Number(deal.price) > 0;
  const hasCompare =
    deal.originalPrice != null && Number(deal.originalPrice) > Number(deal.price ?? 0);
  const canAdd = hasPrice;

  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-60px" }}
      transition={{ duration: 0.5 }}
      whileHover={{ y: -4 }}
      className="group relative text-left rounded-3xl bg-card border border-border p-6 overflow-hidden hover:border-primary/50 transition-colors flex flex-col"
    >
      <div className="absolute -top-16 -right-16 h-40 w-40 rounded-full bg-primary/20 blur-3xl opacity-0 group-hover:opacity-100 transition-opacity" />
      {deal.image ? (
        <div className="relative mb-4 overflow-hidden rounded-2xl aspect-[16/9]">
          <img
            src={resolveMediaUrl(deal.image)}
            alt=""
            className="h-full w-full object-cover"
          />
        </div>
      ) : null}
      <div className="relative flex items-start justify-between gap-3">
        <div className="grid place-items-center h-12 w-12 rounded-2xl bg-gradient-primary shadow-glow">
          {code ? (
            <Tag className="h-6 w-6 text-primary-foreground" />
          ) : deal.showCountdown ? (
            <Timer className="h-6 w-6 text-primary-foreground" />
          ) : (
            <Percent className="h-6 w-6 text-primary-foreground" />
          )}
        </div>
        {code ? (
          <span className="text-xs font-mono px-2.5 py-1 rounded-full bg-primary/15 text-primary border border-primary/30">
            {code}
          </span>
        ) : null}
      </div>
      <h3 className="relative mt-6 text-xl font-bold">{deal.title}</h3>
      {deal.description ? (
        <p className="relative mt-1 text-sm text-muted-foreground">{deal.description}</p>
      ) : null}
      {items.length > 0 ? (
        <ul className="relative mt-3 space-y-1 text-sm text-muted-foreground">
          {items.slice(0, 4).map((item) => (
            <li key={item.id || `${item.name}-${item.qty}`}>
              {item.qty}× {item.name}
              {item.itemType && item.itemType !== "product" ? (
                <span className="ml-1 text-[10px] uppercase tracking-wide opacity-70">
                  ({item.itemType})
                </span>
              ) : null}
            </li>
          ))}
          {items.length > 4 ? <li>+{items.length - 4} more</li> : null}
        </ul>
      ) : null}
      <div className="relative mt-auto pt-6">
        {hasPrice ? (
          <div className="flex items-baseline gap-2">
            <p className="text-3xl font-display font-bold text-gradient-primary">
              Rs {Number(deal.price).toFixed(0)}
            </p>
            {hasCompare ? (
              <span className="text-sm text-muted-foreground line-through">
                Rs {Number(deal.originalPrice).toFixed(0)}
              </span>
            ) : null}
          </div>
        ) : (
          <p className="text-3xl font-display font-bold text-gradient-primary">{badge}</p>
        )}
        {hasPrice && badge ? (
          <p className="mt-1 text-sm font-medium text-primary">{badge}</p>
        ) : null}
        {showTimer ? (
          <p className="mt-3 text-xs font-mono text-muted-foreground flex items-center gap-1.5">
            <Timer className="h-3.5 w-3.5" />
            Ends in {formatCountdown(remaining!)}
          </p>
        ) : null}
        {canAdd ? (
          <button
            type="button"
            onClick={() => onAdd(deal)}
            disabled={justAdded}
            className="mt-4 w-full inline-flex items-center justify-center gap-2 rounded-xl bg-primary text-primary-foreground px-4 py-2.5 text-sm font-semibold hover:opacity-90 transition disabled:opacity-70"
          >
            {justAdded ? (
              <>
                <Check className="h-4 w-4" /> Added to cart
              </>
            ) : (
              <>
                <ShoppingBag className="h-4 w-4" /> Add to cart
              </>
            )}
          </button>
        ) : null}
      </div>
    </motion.div>
  );
}

export function HotDeals() {
  const [deals, setDeals] = useState<PublicDeal[]>([]);
  const [loading, setLoading] = useState(true);
  const [now, setNow] = useState(() => Date.now());
  const [addedId, setAddedId] = useState<string | null>(null);
  const [selectedDeal, setSelectedDeal] = useState<PublicDeal | null>(null);
  const [extraAddonIds, setExtraAddonIds] = useState<string[]>([]);
  const addItem = useCartStore((s) => s.addItem);
  const menuAddons = useMenuStore((s) => s.addons);
  const loadMenu = useMenuStore((s) => s.loadMenu);

  const loadDeals = useCallback(async (showLoading = false) => {
    if (showLoading) setLoading(true);
    try {
      const list = await fetchPublicDeals();
      setDeals(list);
    } catch {
      if (showLoading) setDeals([]);
    } finally {
      if (showLoading) setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadMenu({ silent: true });
    loadDeals(true);
    const intervalId = window.setInterval(() => loadDeals(false), DEALS_POLL_MS);

    const onVisible = () => {
      if (document.visibilityState === "visible") loadDeals(false);
    };
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("focus", onVisible);

    return () => {
      window.clearInterval(intervalId);
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("focus", onVisible);
    };
  }, [loadDeals, loadMenu]);

  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const openDealModal = (deal: PublicDeal) => {
    setSelectedDeal(deal);
    setExtraAddonIds([]);
    document.body.style.overflow = "hidden";
  };

  const closeDealModal = () => {
    setSelectedDeal(null);
    setExtraAddonIds([]);
    document.body.style.overflow = "auto";
  };

  const toggleExtraAddon = (id: string) => {
    setExtraAddonIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const confirmAddDeal = () => {
    if (!selectedDeal) return;
    const price = Number(selectedDeal.price ?? 0);
    if (!Number.isFinite(price) || price <= 0) return;

    const items = selectedDeal.items || [];
    const bundle = items.map((i) => `${i.qty}× ${i.name}`).join(", ");
    const chosen = menuAddons.filter((a) => extraAddonIds.includes(a.id));
    const addonTotal = chosen.reduce((sum, a) => sum + Number(a.price || 0), 0);
    const addonNames = chosen.map((a) => a.name);
    const noteParts = [
      bundle ? `Includes: ${bundle}` : null,
      addonNames.length ? `Extra addons: ${addonNames.join(", ")}` : null,
      selectedDeal.couponCode ? `Promo code: ${selectedDeal.couponCode}` : null,
    ].filter(Boolean);

    addItem({
      productId: `deal:${selectedDeal.id}`,
      name: selectedDeal.title,
      desc: selectedDeal.description || bundle || "Deal combo",
      price: price + addonTotal,
      currency: "Rs ",
      src: resolveMediaUrl(selectedDeal.image) || "",
      addons: [...(bundle ? [bundle] : []), ...addonNames],
      selectedAddons: chosen,
      specialInstructions: noteParts.join(" · ") || undefined,
      quantity: 1,
    });

    setAddedId(selectedDeal.id);
    closeDealModal();
    window.setTimeout(
      () => setAddedId((cur) => (cur === selectedDeal.id ? null : cur)),
      1600
    );
  };

  const visible = deals.filter((d) => isDealLiveNow(d, now));
  const modalAddonTotal = menuAddons
    .filter((a) => extraAddonIds.includes(a.id))
    .reduce((sum, a) => sum + Number(a.price || 0), 0);

  if (!loading && visible.length === 0) return null;

  return (
    <section id="deals" className="py-20 lg:py-28">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <SectionHeader
          eyebrow="Hot Deals"
          title="Flame-priced offers"
          subtitle="Limited-time combos — add to cart, pick extra addons, and checkout."
        />

        {loading ? (
          <div className="mt-12 grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {[0, 1, 2].map((i) => (
              <div
                key={i}
                className="h-48 rounded-3xl bg-muted/40 animate-pulse border border-border"
              />
            ))}
          </div>
        ) : (
          <div className="mt-12 grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {visible.map((deal) => (
              <DealCard
                key={deal.id}
                deal={deal}
                now={now}
                onAdd={openDealModal}
                justAdded={addedId === deal.id}
              />
            ))}
          </div>
        )}
      </div>

      <AnimatePresence>
        {selectedDeal ? (
          <motion.div
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={closeDealModal}
          >
            <motion.div
              initial={{ opacity: 0, y: 20, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 12, scale: 0.98 }}
              className="w-full max-w-md rounded-3xl bg-background border border-border p-6 shadow-xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h3 className="text-xl font-bold">{selectedDeal.title}</h3>
                  <p className="text-sm text-muted-foreground mt-1">
                    Deal price Rs {Number(selectedDeal.price || 0).toFixed(0)}
                    {modalAddonTotal > 0
                      ? ` + extras Rs ${modalAddonTotal.toFixed(0)}`
                      : ""}
                  </p>
                </div>
                <button type="button" onClick={closeDealModal} className="p-1 rounded-lg hover:bg-muted">
                  <X className="h-5 w-5" />
                </button>
              </div>

              {(selectedDeal.items || []).length > 0 ? (
                <div className="mt-4">
                  <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    Included
                  </p>
                  <ul className="mt-2 space-y-1 text-sm">
                    {(selectedDeal.items || []).map((item) => (
                      <li key={item.id || item.name}>
                        {item.qty}× {item.name}
                        {item.itemType && item.itemType !== "product" ? (
                          <span className="ml-1 text-[10px] uppercase opacity-60">
                            ({item.itemType})
                          </span>
                        ) : null}
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}

              {menuAddons.length > 0 ? (
                <div className="mt-5">
                  <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    Add extras
                  </p>
                  <div className="mt-2 space-y-2 max-h-48 overflow-y-auto">
                    {menuAddons.map((addon: MenuAddon) => (
                      <label
                        key={addon.id}
                        className="flex items-center justify-between gap-3 rounded-xl border px-3 py-2 text-sm cursor-pointer hover:bg-muted/40"
                      >
                        <span className="flex items-center gap-2">
                          <input
                            type="checkbox"
                            checked={extraAddonIds.includes(addon.id)}
                            onChange={() => toggleExtraAddon(addon.id)}
                          />
                          {addon.name}
                        </span>
                        <span className="text-muted-foreground">
                          +Rs {Number(addon.price || 0).toFixed(0)}
                        </span>
                      </label>
                    ))}
                  </div>
                </div>
              ) : null}

              <button
                type="button"
                onClick={confirmAddDeal}
                className="mt-6 w-full inline-flex items-center justify-center gap-2 rounded-xl bg-primary text-primary-foreground px-4 py-2.5 text-sm font-semibold hover:opacity-90"
              >
                <ShoppingBag className="h-4 w-4" />
                Add to cart · Rs {(Number(selectedDeal.price || 0) + modalAddonTotal).toFixed(0)}
              </button>
            </motion.div>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </section>
  );
}

export function SectionHeader({
  eyebrow,
  title,
  subtitle,
}: {
  eyebrow: string;
  title: string;
  subtitle?: string;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-80px" }}
      transition={{ duration: 0.5 }}
      className="max-w-2xl"
    >
      <span className="text-xs font-medium tracking-[0.2em] uppercase text-primary">
        {eyebrow}
      </span>
      <h2 className="mt-3 text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight">
        {title}
      </h2>
      {subtitle && (
        <p className="mt-4 text-base text-muted-foreground">{subtitle}</p>
      )}
    </motion.div>
  );
}
