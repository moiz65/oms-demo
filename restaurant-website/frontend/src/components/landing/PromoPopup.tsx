import { AnimatePresence, motion } from "motion/react";
import { X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import {
  fetchWebsiteSections,
  resolveMediaUrl,
  type WebsiteSection,
} from "@/lib/api";
import { getStoredBranchId } from "@/lib/branchSelection";
import { useMenuStore } from "@/store/MenuStore";

export function PromoPopup() {
  const selectedBranchId = useMenuStore((s) => s.selectedBranchId);
  const [popup, setPopup] = useState<WebsiteSection | null>(null);
  const [open, setOpen] = useState(false);
  const dismissedIds = useRef(new Set<string>());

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
        if (!next?.image || dismissedIds.current.has(next.id)) {
          setPopup(null);
          setOpen(false);
          return;
        }
        setPopup(next);
        showTimer = setTimeout(() => {
          if (active) setOpen(true);
        }, 900);
      } catch (error) {
        if (active) {
          console.error("Unable to load promotion", error);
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
    if (popup) dismissedIds.current.add(popup.id);
    setOpen(false);
  };

  const imageSrc = popup ? resolveMediaUrl(popup.image) : "";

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
          {/* Backdrop */}
          <motion.button
            type="button"
            aria-label="Close promotion"
            className="absolute inset-0 cursor-pointer bg-black/70 backdrop-blur-md"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={close}
          />

          {/* Card */}
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label={popup.title || "Promotion"}
            initial={{ opacity: 0, scale: 0.86, y: 36 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.92, y: 20 }}
            transition={{ type: "spring", damping: 22, stiffness: 280 }}
            className="relative z-10 flex w-full max-w-[26rem] flex-col overflow-hidden rounded-[1.75rem] border border-white/10 shadow-2xl"
          >
            {/* Close button */}
            <button
              type="button"
              onClick={close}
              aria-label="Close"
              className="absolute right-3 top-3 z-20 grid h-10 w-10 cursor-pointer place-items-center rounded-full border border-white/15 bg-black/45 text-white backdrop-blur-md transition hover:scale-105 hover:bg-black/65 active:scale-95"
            >
              <X className="h-4 w-4" />
            </button>

            {/* Image — full fit with contain, neutral backdrop */}
            <div className="relative flex w-full items-center justify-center">
              <motion.img
                src={imageSrc}
                alt={popup.title || "Promotion"}
                className="block h-auto max-h-[80vh] w-full object-contain"
                initial={{ scale: 1.04, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
              />
            </div>
          </motion.div>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}