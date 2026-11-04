import { useEffect, useRef } from "react";
import { useRouterState } from "@tanstack/react-router";
import { trackPageView } from "@/lib/metaPixel";

/**
 * Base pixel PageView runs once from <head>. For SPA navigations,
 * fire PageView again on each pathname change (skip the first mount).
 */
export function MetaPixelSpaPageViews() {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const isFirst = useRef(true);

  useEffect(() => {
    if (isFirst.current) {
      isFirst.current = false;
      return;
    }
    trackPageView();
  }, [pathname]);

  return null;
}
