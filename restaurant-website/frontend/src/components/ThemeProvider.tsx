import {
  createContext,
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

const PREVIEW_MESSAGE = "restaurant-theme-preview";
const PREVIEW_READY_MESSAGE = "restaurant-theme-preview-ready";
const PREVIEW_REQUEST_MESSAGE = "restaurant-theme-preview-request";

const FALLBACK_LOGO = fallbackLogo;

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

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setTheme] = useState<WebsiteTheme>(DEFAULT_THEME);
  const [loading, setLoading] = useState(true);
  const [isPreview, setIsPreview] = useState(false);
  const hasReceivedPreview = useRef(false);
  const lastPreviewBranch = useRef<string | null | undefined>(undefined);

  useEffect(() => {
    let active = true;
    let latestRequest = 0;
    let hasAppliedTheme = false;

    const loadTheme = async () => {
      const requestId = ++latestRequest;
      try {
        const remote: unknown = await fetchWebsiteTheme();
        if (!active || hasReceivedPreview.current || requestId !== latestRequest) return;
        const next = safeNormalize(remote);
        applyWebsiteTheme(next);
        hasAppliedTheme = true;
        setTheme(next);
      } catch (error) {
        if (!active || hasReceivedPreview.current || requestId !== latestRequest) return;
        console.error("Unable to load public website theme", error);
        if (!hasAppliedTheme) applyWebsiteTheme(DEFAULT_THEME);
      } finally {
        if (active && requestId === latestRequest) setLoading(false);
      }
    };

    const refreshWhenVisible = () => {
      if (document.visibilityState === "visible") void loadTheme();
    };

    void loadTheme();
    window.addEventListener("focus", refreshWhenVisible);
    document.addEventListener("visibilitychange", refreshWhenVisible);

    return () => {
      active = false;
      window.removeEventListener("focus", refreshWhenVisible);
      document.removeEventListener("visibilitychange", refreshWhenVisible);
    };
  }, []);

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
        const branchId = typeof payload.previewBranchId === "string" && payload.previewBranchId.trim()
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
      setLoading(false);
    };
    window.addEventListener("message", onMessage);
    if (window.parent !== window) {
      window.parent.postMessage({ type: PREVIEW_READY_MESSAGE }, "*");
    }
    return () => window.removeEventListener("message", onMessage);
  }, []);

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
      {loading && (
        <div
          className="flex min-h-screen items-center justify-center bg-background text-foreground"
          role="status"
        >
          Loading...
        </div>
      )}
      <div hidden={loading}>{children}</div>
    </ThemeContext.Provider>
  );
}