import { useEffect } from "react";
import { useMenuStore } from "@/store/MenuStore";

const MENU_POLL_MS = 30_000;

/**
 * Keeps the public menu in sync so newly activated products/categories
 * appear without a full page refresh.
 */
export function CatalogLiveSync() {
  const loadMenu = useMenuStore((s) => s.loadMenu);

  useEffect(() => {
    loadMenu({ silent: false });

    const intervalId = window.setInterval(() => {
      loadMenu({ silent: true });
    }, MENU_POLL_MS);

    const onVisible = () => {
      if (document.visibilityState === "visible") {
        loadMenu({ silent: true });
      }
    };
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("focus", onVisible);

    return () => {
      window.clearInterval(intervalId);
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("focus", onVisible);
    };
  }, [loadMenu]);

  return null;
}
