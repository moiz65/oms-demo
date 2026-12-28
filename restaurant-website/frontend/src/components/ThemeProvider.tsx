import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { fetchWebsiteTheme, resolveMediaUrl } from "@/lib/api";
import { getStoredBranchId } from "@/lib/branchSelection";
import { useMenuStore } from "@/store/MenuStore";
import {
  applyWebsiteTheme,
  DEFAULT_THEME,
  normalizeTheme,
  type ThemeLayout,
  type WebsiteTheme,
} from "@/lib/theme";
import fallbackLogo from "@/assets/bunmates.jpg?url";
import BurgerPreloader from "./BurgerPreloader";

const PREVIEW_MESSAGE = "restaurant-theme-preview";
const PREVIEW_READY_MESSAGE = "restaurant-theme-preview-ready";
const PREVIEW_REQUEST_MESSAGE = "restaurant-theme-preview-request";

const FALLBACK_LOGO = fallbackLogo;

// Minimum time the preloader stays visible (ms) so it never flashes.
const MIN_PRELOADER_MS = 600;
// Max time we wait for fonts / images before giving up (ms).
const ASSET_WAIT_MS = 4000;

type ThemeContextValue = {
  theme: WebsiteTheme;
  layout: ThemeLayout;
  logoUrl: string;
  loading: boolean;
  isPreview: boolean;
};

const ThemeContext = createContext<ThemeContextValue>({
  theme: DEFAULT_THEME,
  layout: DEFAULT_THEME.layout,
  logoUrl: FALLBACK_LOGO,
  loading: true,
  isPreview: false,
});

export function useWebsiteTheme() {
  return useContext(ThemeContext);
}

/**
 * Accepts `unknown` so it works regardless of what `fetchWebsiteTheme()`
 * is typed as. Delegates to `normalizeTheme` when the value looks like a
 * theme; otherwise falls back to `DEFAULT_THEME`.
 */
function safeNormalize(input: unknown): WebsiteTheme {
  if (!input || typeof input !== "object") {
    return DEFAULT_THEME;
  }
  const rec = input as Record<string, unknown>;
  const candidate: Partial<WebsiteTheme> = {
    presetId: typeof rec.presetId === "string" ? rec.presetId : undefined,
    tokens:
      rec.tokens && typeof rec.tokens === "object"
        ? (rec.tokens as WebsiteTheme["tokens"])
        : undefined,
    layout:
      rec.layout && typeof rec.layout === "object"
        ? (rec.layout as WebsiteTheme["layout"])
        : undefined,
  };
  return normalizeTheme(candidate);
}

/** Local, dependency-free logo resolver — never throws. */
function pickLogoUrl(theme: WebsiteTheme | null | undefined): string {
  const raw = theme?.tokens?.logoUrl;
  if (typeof raw !== "string") return "";
  const trimmed = raw.trim();
  if (!trimmed) return "";
  if (/^data:image\//i.test(trimmed)) return trimmed;
  // A root-relative path such as /uploads/logo.png lives on the API server,
  // not on the website's own domain.
  if (/^\/(?!\/)/.test(trimmed)) return resolveMediaUrl(trimmed);
  if (/^\/\//.test(trimmed)) return trimmed;
  if (/^https?:\/\//i.test(trimmed)) {
    try {
      const u = new URL(trimmed);
      if (u.protocol === "http:" || u.protocol === "https:") return trimmed;
    } catch {
      return "";
    }
    return "";
  }
  return "";
}

/** Wait for `ms` milliseconds. */
function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Wait for the next two animation frames so React can paint. */
function waitForPaint(): Promise<void> {
  return new Promise<void>((resolve) =>
    requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
  );
}

/**
 * Wait until fonts are loaded and above-the-fold images are decoded.
 * Everything is bounded by ASSET_WAIT_MS so the preloader never hangs.
 */
async function waitForAssets(): Promise<void> {
  // 1) Fonts
  if (document.fonts?.ready) {
    await Promise.race([document.fonts.ready, sleep(ASSET_WAIT_MS)]);
  }

  // 2) Above-the-fold images
  const imgs = Array.from(document.images).filter((img) => {
    const rect = img.getBoundingClientRect();
    return rect.top < window.innerHeight && rect.bottom > 0;
  });

  await Promise.allSettled(
    imgs.map((img) => {
      if (img.complete) {
        // Already loaded — decode is best-effort.
        return (img.decode?.().catch(() => {}) ?? Promise.resolve()) as Promise<void>;
      }
      return new Promise<void>((resolve) => {
        let settled = false;
        const done = () => {
          if (settled) return;
          settled = true;
          resolve();
        };
        img.addEventListener("load", done, { once: true });
        img.addEventListener("error", done, { once: true });
        setTimeout(done, ASSET_WAIT_MS);
      });
    }),
  );

  // 3) Let the browser paint at least two frames.
  await waitForPaint();
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setTheme] = useState<WebsiteTheme>(DEFAULT_THEME);
  const [loading, setLoading] = useState(true);
  const [isPreview, setIsPreview] = useState(false);
  const hasReceivedPreview = useRef(false);
  const lastPreviewBranch = useRef<string | null | undefined>(undefined);
  const startTimeRef = useRef(Date.now());
  const finishedRef = useRef(false);

  /**
   * Called once when the theme is ready. Waits for the minimum visible
   * duration, then for fonts + above-the-fold images, then for two paint
   * frames before hiding the preloader.
   */
  const finishLoading = useCallback(async () => {
    if (finishedRef.current) return;
    finishedRef.current = true;

    const elapsed = Date.now() - startTimeRef.current;
    if (elapsed < MIN_PRELOADER_MS) {
      await sleep(MIN_PRELOADER_MS - elapsed);
    }

    try {
      await waitForAssets();
    } catch {
      /* never block the app on asset waiting */
    }

    setLoading(false);
  }, []);

  useEffect(() => {
    let active = true;
    let latestRequest = 0;
    let currentTheme = DEFAULT_THEME;
    let controller: AbortController | null = null;

    const loadTheme = async () => {
      if (hasReceivedPreview.current) return;
      const requestId = ++latestRequest;
      controller?.abort();
      const requestController = new AbortController();
      controller = requestController;
      const timeout = window.setTimeout(() => requestController.abort(), 15_000);
      try {
        const remote = await fetchWebsiteTheme(requestController.signal);
        if (!active || hasReceivedPreview.current || requestId !== latestRequest) return;
        currentTheme = safeNormalize(remote);
      } catch (error) {
        if (!active || hasReceivedPreview.current || requestId !== latestRequest) return;
        console.error("Unable to load public website theme", error);
      } finally {
        window.clearTimeout(timeout);
      }
      applyWebsiteTheme(currentTheme);
      setTheme(currentTheme);
      void finishLoading();
    };

    const refreshWhenVisible = () => {
      if (document.visibilityState === "visible") void loadTheme();
    };

    void loadTheme();
    const interval = window.setInterval(refreshWhenVisible, 30_000);
    window.addEventListener("focus", refreshWhenVisible);
    document.addEventListener("visibilitychange", refreshWhenVisible);

    return () => {
      active = false;
      controller?.abort();
      window.clearInterval(interval);
      window.removeEventListener("focus", refreshWhenVisible);
      document.removeEventListener("visibilitychange", refreshWhenVisible);
    };
  }, [finishLoading]);

  // Admin Theme Studio pushes live drafts via postMessage into this iframe.
  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      if (window.parent === window || event.source !== window.parent) return;
      const data = event.data;
      if (!data || typeof data !== "object") return;
      const payload = data as Record<string, unknown>;
      if (payload.type === PREVIEW_REQUEST_MESSAGE) {
        window.parent.postMessage({ type: PREVIEW_READY_MESSAGE }, event.origin);
        return;
      }
      if (payload.type !== PREVIEW_MESSAGE) return;
      if (!payload.theme || typeof payload.theme !== "object") return;
      if (
        (payload.previewBranchId === null || typeof payload.previewBranchId === "string") &&
        payload.previewBranchId !== lastPreviewBranch.current
      ) {
        lastPreviewBranch.current = payload.previewBranchId;
        const branchId =
          typeof payload.previewBranchId === "string" && payload.previewBranchId.trim()
            ? payload.previewBranchId
            : getStoredBranchId();
        const menu = useMenuStore.getState();
        if (menu.selectedBranchId !== branchId) {
          menu.setSelectedBranchId(branchId);
          if (!branchId) void menu.loadMenu({ branchId: null });
        }
      }
      hasReceivedPreview.current = true;
      setIsPreview(true);
      const next = safeNormalize(payload.theme);
      applyWebsiteTheme(next);
      setTheme(next);
      void finishLoading();
    };
    window.addEventListener("message", onMessage);
    if (window.parent !== window) {
      window.parent.postMessage({ type: PREVIEW_READY_MESSAGE }, "*");
    }
    return () => window.removeEventListener("message", onMessage);
  }, [finishLoading]);

  const value = useMemo(() => {
    const fromTheme = pickLogoUrl(theme);
    const logoUrl = fromTheme || FALLBACK_LOGO;
    const ctx: ThemeContextValue = {
      theme,
      layout: theme.layout,
      logoUrl,
      loading,
      isPreview,
    };
    return ctx;
  }, [theme, loading, isPreview]);

  return (
    <ThemeContext.Provider value={value}>
      {loading && <BurgerPreloader brand="Loading" />}
      <div
        hidden={loading}
        style={{
          opacity: loading ? 0 : 1,
          transition: "opacity 200ms ease",
        }}
      >
        {children}
      </div>
    </ThemeContext.Provider>
  );
}