import { AnimatePresence, motion } from "motion/react";
import { ArrowRight, Sparkles, X } from "lucide-react";
import { useEffect, useState } from "react";
import {
  fetchWebsiteSections,
  resolveMediaUrl,
  type WebsiteSection,
} from "@/lib/api";
import { getStoredBranchId } from "@/lib/branchSelection";
import { useMenuStore } from "@/store/MenuStore";

const SESSION_KEY_PREFIX = "promo_popup_dismissed:";

function dismissKey(id: string) {
  return `${SESSION_KEY_PREFIX}${id}`;
}

function wasDismissed(id: string) {
  if (typeof window === "undefined") return true;
  try {
    return sessionStorage.getItem(dismissKey(id)) === "1";
  } catch {
    return false;
  }
}

function markDismissed(id: string) {
  try {
    sessionStorage.setItem(dismissKey(id), "1");
  } catch {
    /* ignore quota / private mode */
  }
}

export function PromoPopup() {
  const selectedBranchId = useMenuStore((s) => s.selectedBranchId);
  const [popup, setPopup] = useState<WebsiteSection | null>(null);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const branchId = selectedBranchId || getStoredBranchId();
    if (!branchId) {
      setPopup(null);
      setOpen(false);
      return;
    }

    let active = true;
    let showTimer: ReturnType<typeof setTimeout> | undefined;

    async function load() {
      try {
        const data = await fetchWebsiteSections(branchId);
        if (!active) return;
        const next = data.promoPopup;
        if (!next?.image || wasDismissed(next.id)) {
          setPopup(null);
          setOpen(false);
          return;
        }
        setPopup(next);
        showTimer = setTimeout(() => {
          if (active) setOpen(true);
        }, 900);
      } catch {
        if (active) {
          setPopup(null);
          setOpen(false);
        }
      }
    }

    load();
    return () => {
      active = false;
      if (showTimer) clearTimeout(showTimer);
    };
  }, [selectedBranchId]);

  const close = () => {
    if (popup) markDismissed(popup.id);
    setOpen(false);
  };

  const handleCta = () => {
    if (!popup) return;
    markDismissed(popup.id);
    setOpen(false);
    if (popup.ctaUrl) {
      window.location.assign(popup.ctaUrl);
    }
  };

  const imageSrc = popup ? resolveMediaUrl(popup.image) : "";
  const ctaLabel = (popup?.ctaLabel || "").trim();
  const ctaUrl = (popup?.ctaUrl || "").trim();
  const showCta = Boolean(ctaLabel || ctaUrl);
  const ctaText = ctaLabel || "Claim offer";

  return (
    <AnimatePresence>
      {open && popup && imageSrc ? (
        <motion.div
          className="fixed inset-0 z-[80] flex items-center justify-center p-4 sm:p-6"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.28 }}
        >
          <motion.button
            type="button"
            aria-label="Close promotion"
            className="absolute inset-0 bg-black/70 backdrop-blur-md cursor-pointer"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={close}
          />

          {/* Ambient brand glow behind the card */}
          <motion.div
            aria-hidden
            className="pointer-events-none absolute h-[28rem] w-[28rem] rounded-full bg-primary/25 blur-3xl"
            initial={{ scale: 0.6, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0.8, opacity: 0 }}
            transition={{ duration: 0.5 }}
          />

          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label={popup.title || "Promotion"}
            initial={{ opacity: 0, scale: 0.86, y: 36, rotateX: 8 }}
            animate={{ opacity: 1, scale: 1, y: 0, rotateX: 0 }}
            exit={{ opacity: 0, scale: 0.92, y: 20 }}
            transition={{ type: "spring", damping: 22, stiffness: 280 }}
            className="relative z-10 w-full max-w-[26rem] overflow-hidden rounded-[1.75rem] border border-white/10 bg-card shadow-elegant"
            style={{ perspective: 1200 }}
          >
            {/* Soft rim light */}
            <div
              aria-hidden
              className="pointer-events-none absolute inset-0 rounded-[1.75rem] ring-1 ring-inset ring-white/10"
            />

            <button
              type="button"
              onClick={close}
              aria-label="Close"
              className="absolute right-3 top-3 z-20 grid h-10 w-10 place-items-center rounded-full border border-white/15 bg-black/45 text-white backdrop-blur-md transition hover:bg-black/65 hover:scale-105 active:scale-95 cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>

            {/* Image stage */}
            <div className="relative aspect-[4/5] sm:aspect-[5/6] overflow-hidden">
              <motion.img
                src={imageSrc}
                alt={popup.title || "Promotion"}
                className="absolute inset-0 h-full w-full object-cover"
                initial={{ scale: 1.12 }}
                animate={{ scale: 1 }}
                transition={{ duration: 1.1, ease: [0.22, 1, 0.36, 1] }}
              />

              {/* Cinematic overlays */}
              <div
                aria-hidden
                className="absolute inset-0 bg-gradient-to-t from-black via-black/45 to-black/10"
              />
              <div
                aria-hidden
                className="absolute inset-x-0 top-0 h-28 bg-gradient-to-b from-black/50 to-transparent"
              />
              <div
                aria-hidden
                className="absolute -bottom-8 left-1/2 h-40 w-56 -translate-x-1/2 rounded-full bg-primary/40 blur-3xl"
              />

              {/* Floating spark dots */}
              <motion.span
                aria-hidden
                className="absolute left-[18%] top-[22%] h-1.5 w-1.5 rounded-full bg-white/80"
                animate={{ y: [0, -8, 0], opacity: [0.4, 1, 0.4] }}
                transition={{ duration: 2.4, repeat: Infinity, ease: "easeInOut" }}
              />
              <motion.span
                aria-hidden
                className="absolute right-[22%] top-[34%] h-1 w-1 rounded-full bg-primary-glow"
                animate={{ y: [0, -10, 0], opacity: [0.35, 1, 0.35] }}
                transition={{ duration: 2.8, repeat: Infinity, ease: "easeInOut", delay: 0.4 }}
              />
              <motion.span
                aria-hidden
                className="absolute left-[28%] top-[48%] h-1 w-1 rounded-full bg-white/60"
                animate={{ y: [0, -6, 0], opacity: [0.25, 0.9, 0.25] }}
                transition={{ duration: 3.1, repeat: Infinity, ease: "easeInOut", delay: 0.8 }}
              />

              {/* Content anchored over image */}
              <div className="absolute inset-x-0 bottom-0 z-10 p-5 sm:p-6 space-y-4">
                <motion.div
                  initial={{ opacity: 0, y: 14 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.18, duration: 0.35 }}
                  className="inline-flex items-center gap-1.5 rounded-full border border-primary/40 bg-primary/20 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-primary-foreground backdrop-blur-md shadow-glow"
                >
                  <Sparkles className="h-3.5 w-3.5 text-primary-glow" />
                  Limited offer
                </motion.div>

                {popup.title ? (
                  <motion.h2
                    initial={{ opacity: 0, y: 16 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.26, duration: 0.4 }}
                    className="max-w-[16ch] text-3xl sm:text-4xl font-bold leading-[1.05] tracking-tight text-white drop-shadow-[0_2px_20px_rgba(0,0,0,0.55)]"
                  >
                    {popup.title}
                  </motion.h2>
                ) : null}

                {showCta ? (
                  <motion.button
                    type="button"
                    onClick={handleCta}
                    initial={{ opacity: 0, y: 18 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.36, duration: 0.4 }}
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.98 }}
                    className="group relative w-full overflow-hidden inline-flex items-center justify-center gap-2 h-12 rounded-full bg-gradient-primary text-primary-foreground font-semibold shadow-glow cursor-pointer"
                  >
                    <span className="absolute inset-0 bg-white/0 transition group-hover:bg-white/10" />
                    <span className="relative">{ctaText}</span>
                    <ArrowRight className="relative h-4 w-4 transition-transform group-hover:translate-x-0.5" />
                  </motion.button>
                ) : null}

                <motion.button
                  type="button"
                  onClick={close}
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ delay: 0.48, duration: 0.3 }}
                  className="w-full text-center text-sm text-white/55 hover:text-white/85 transition-colors cursor-pointer"
                >
                  Maybe later
                </motion.button>
              </div>
            </div>
          </motion.div>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}
