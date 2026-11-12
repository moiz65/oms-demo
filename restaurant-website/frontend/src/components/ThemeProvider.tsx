import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { fetchWebsiteTheme } from "@/lib/api";
import {
  applyWebsiteTheme,
  DEFAULT_THEME,
  normalizeTheme,
  type ThemeLayout,
  type WebsiteTheme,
} from "@/lib/theme";

const PREVIEW_MESSAGE = "restaurant-theme-preview";

type ThemeContextValue = {
  theme: WebsiteTheme;
  layout: ThemeLayout;
  loading: boolean;
};

const ThemeContext = createContext<ThemeContextValue>({
  theme: DEFAULT_THEME,
  layout: DEFAULT_THEME.layout,
  loading: true,
});

export function useWebsiteTheme() {
  return useContext(ThemeContext);
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setTheme] = useState<WebsiteTheme>(DEFAULT_THEME);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    applyWebsiteTheme(DEFAULT_THEME);

    fetchWebsiteTheme()
      .then((remote) => {
        if (!active) return;
        const next = normalizeTheme(remote);
        setTheme(next);
        applyWebsiteTheme(next);
      })
      .catch(() => {
        if (!active) return;
        applyWebsiteTheme(DEFAULT_THEME);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  // Admin Theme Studio can push live drafts via postMessage into this iframe.
  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      const data = event.data;
      if (!data || data.type !== PREVIEW_MESSAGE) return;
      if (!data.theme || typeof data.theme !== "object") return;
      const next = normalizeTheme(data.theme);
      setTheme(next);
      applyWebsiteTheme(next);
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, []);

  const value = useMemo(
    () => ({ theme, layout: theme.layout, loading }),
    [theme, loading],
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}
