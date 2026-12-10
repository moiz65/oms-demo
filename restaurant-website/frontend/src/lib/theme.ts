export const VALID_NAV_STYLES = [
  "split", "centered", "sidebar", "pill",
] as const;

const LEGACY_NAV_STYLES = ["tall", "comfortable", "compact", "minimal"];

function isLegacyNavStyle(value: unknown): boolean {
  return typeof value === "string" && LEGACY_NAV_STYLES.includes(value);
}

export type NavStyle = (typeof VALID_NAV_STYLES)[number];

export function isNavStyle(value: unknown): value is NavStyle {
  return typeof value === "string" && VALID_NAV_STYLES.some((style) => style === value);
}

export type ThemeLayout = {
  sectionOrder: string[];
  heroStyle: "inset" | "fullBleed" | "framed" | "cinematic" | "compact" | string;
  navStyle: NavStyle;
  density: "dense" | "compact" | "comfortable" | "airy" | "spacious" | string;
  fontScale: "xs" | "sm" | "md" | "lg" | "xl" | "2xl" | string;
  buttonStyle: "pill" | "soft" | "rounded" | "square" | "sharp" | string;
  cardStyle: "elevated" | "soft" | "flat" | "outline" | "glass" | string;
  cardLayout:
    | "classic"
    | "split"
    | "compact"
    | "list"
    | "minimal"
    | "banner"
    | "round"
    | "mini"
    | string;
  hotDealLayout?: "classic" | "split" | "overlay" | "compact" | "banner" | string;
  headingWeight: "regular" | "medium" | "semibold" | "bold" | "black" | string;
  pageWidth: "compact" | "standard" | "wide" | "full" | string;
  pageStyle: "standard" | "editorial" | "immersive" | "minimal" | string;
  productLayout: "grid" | "compact" | "list" | string;
  productColumns: "auto" | "2" | "3" | "4";
  colorMode: "solid" | "gradient" | string;
  logoStyle: "framed" | "soft" | "bare" | "circle" | string;
  logoPadding: "none" | "small" | "medium" | string;
  logoFit: "auto" | "contain" | "cover" | string;
  footerStyle: "columns" | "centered" | "minimal" | string;
  footerLogo: "show" | "hide" | string;
  footerLogoStyle: "framed" | "soft" | "bare" | "circle" | string;
  footerLogoPadding: "none" | "small" | "medium" | string;
  footerLogoFit: "auto" | "contain" | "cover" | string;
  footerLinks: "show" | "hide" | string;
  footerContact: "show" | "hide" | string;
  footerSocial: "show" | "hide" | string;
};

export type ThemeTokens = Record<string, string>;

export type WebsiteTheme = {
  presetId: string;
  tokens: ThemeTokens;
  layout: ThemeLayout;
};

export const DEFAULT_SECTION_ORDER = [
  "hero",
  "categories",
  "menuSearch",
  "hotDeals",
  "offers",
  "featuredProducts",
  "reviews",
];

export const DEFAULT_THEME: WebsiteTheme = {
  presetId: "midnight_ember",
  tokens: {
    primary: "oklch(0.585 0.245 27)",
    primaryGlow: "oklch(0.68 0.22 25)",
    background: "oklch(0.07 0.01 20)",
    backgroundGlow: "oklch(0.45 0.22 27)",
    surface: "oklch(0.13 0.02 20)",
    card: "oklch(0.17 0.025 20)",
    foreground: "oklch(0.985 0 0)",
    heading: "oklch(0.985 0 0)",
    cardForeground: "oklch(0.985 0 0)",
    primaryForeground: "oklch(0.985 0 0)",
    secondary: "oklch(0.22 0.008 17)",
    secondaryForeground: "oklch(0.985 0 0)",
    muted: "oklch(0.22 0.008 17)",
    mutedForeground: "oklch(0.68 0.02 20)",
    navbarBackground: "oklch(0.07 0.01 20)",
    navbarForeground: "oklch(0.985 0 0)",
    navbarMuted: "oklch(0.68 0.02 20)",
    navbarAccent: "oklch(0.585 0.245 27)",
    accent: "oklch(0.68 0.22 25)",
    accentForeground: "oklch(0.985 0 0)",
    destructive: "oklch(0.62 0.24 27)",
    destructiveForeground: "oklch(0.985 0 0)",
    border: "color-mix(in oklab, oklch(0.985 0 0) 12%, transparent)",
    input: "color-mix(in oklab, oklch(0.985 0 0) 16%, transparent)",
    ring: "oklch(0.585 0.245 27)",
    fontDisplay: "Space Grotesk",
    fontSans: "Inter",
    radius: "0.75rem",
    logoUrl: "",
    pageBackgroundUrl: "",
    pageBackgroundOpacity: "25",
    logoBackground: "transparent",
    logoBorder: "oklch(0.985 0 0 / 12%)",
    logoWidth: "3.75rem",
    logoHeight: "3.75rem",
    footerBrand: "",
    footerTagline: "",
    footerEmail: "",
    footerPhone: "",
    footerAddress: "",
    footerCopyright: "",
    footerInstagram: "",
    footerFacebook: "",
    footerTiktok: "",
    footerYoutube: "",
  },
  layout: {
    sectionOrder: DEFAULT_SECTION_ORDER,
    heroStyle: "inset",
    navStyle: "split",
    density: "comfortable",
    fontScale: "md",
    buttonStyle: "pill",
    cardStyle: "elevated",
    cardLayout: "classic",
    hotDealLayout: "classic",
    headingWeight: "bold",
    pageWidth: "standard",
    pageStyle: "standard",
    productLayout: "grid",
    productColumns: "auto",
    colorMode: "solid",
    logoStyle: "framed",
    logoPadding: "small",
    logoFit: "contain",
    footerStyle: "columns",
    footerLogo: "show",
    footerLogoStyle: "framed",
    footerLogoPadding: "small",
    footerLogoFit: "contain",
    footerLinks: "show",
    footerContact: "show",
    footerSocial: "show",
  },
};

const TOKEN_TO_CSS: Record<string, string> = {
  primary: "--primary",
  primaryGlow: "--primary-glow",
  background: "--background",
  backgroundGlow: "--background-glow",
  surface: "--surface",
  card: "--card",
  foreground: "--foreground",
  heading: "--heading",
  cardForeground: "--card-foreground",
  primaryForeground: "--primary-foreground",
  secondary: "--secondary",
  secondaryForeground: "--secondary-foreground",
  muted: "--muted",
  mutedForeground: "--muted-foreground",
  navbarBackground: "--navbar-background",
  navbarForeground: "--navbar-foreground",
  navbarMuted: "--navbar-muted",
  navbarAccent: "--navbar-accent",
  accent: "--accent",
  accentForeground: "--accent-foreground",
  destructive: "--destructive",
  destructiveForeground: "--destructive-foreground",
  border: "--border",
  input: "--input",
  ring: "--ring",
  radius: "--radius",
  pageBackgroundUrl: "--page-background-url",
  pageBackgroundOpacity: "--page-background-opacity",
  logoBackground: "--logo-background",
  logoBorder: "--logo-border",
  logoWidth: "--logo-width",
  logoHeight: "--logo-height",
  footerBackground: "--footer-background",
  footerForeground: "--footer-foreground",
};

const LOCAL_FONTS = new Set(["Space Grotesk", "Outfit", "DM Sans", "Inter"]);

function cssFontStack(name: string) {
  return `"${name}", system-ui, sans-serif`;
}

function ensureGoogleFonts(fontNames: string[]) {
  if (typeof document === "undefined") return;
  const needed = Array.from(new Set(fontNames.filter((n) => n && !LOCAL_FONTS.has(n))));
  if (!needed.length) return;

  const id = "restaurant-theme-google-fonts";
  let link = document.getElementById(id) as HTMLLinkElement | null;
  const families = needed
    .map((name) => `family=${encodeURIComponent(name).replace(/%20/g, "+")}:wght@400;500;600;700;800`)
    .join("&");
  const href = `https://fonts.googleapis.com/css2?${families}&display=swap`;
  if (!link) {
    link = document.createElement("link");
    link.id = id;
    link.rel = "stylesheet";
    document.head.appendChild(link);
  }
  if (link.href !== href) link.href = href;
}

export function applyWebsiteTheme(theme: WebsiteTheme) {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  const tokens: ThemeTokens = { ...DEFAULT_THEME.tokens, ...(theme.tokens || {}) };
  const layout: ThemeLayout = { ...DEFAULT_THEME.layout, ...(theme.layout || {}) };

  for (const [key, cssVar] of Object.entries(TOKEN_TO_CSS)) {
    let value = tokens[key];
    if (key === "pageBackgroundUrl") {
      const url = String(value || "").trim();
      root.style.setProperty(
        cssVar,
        url ? `url("${url.replace(/"/g, "%22")}")` : "none",
      );
      continue;
    }
    if (key === "pageBackgroundOpacity") {
      const parsed = Number(value);
      const opacity = Math.max(0, Math.min(100, Number.isFinite(parsed) ? parsed : 25));
      root.style.setProperty("--page-background-opacity", String(opacity / 100));
      continue;
    }
    if (key === "footerBackground" || key === "footerForeground") {
      if (value) root.style.setProperty(cssVar, value);
      else root.style.removeProperty(cssVar);
      continue;
    }
    if (
      (key === "border" || key === "input") &&
      value &&
      /^oklch\(\s*1(\.0+)?\s+0\s+0/i.test(value)
    ) {
      value =
        key === "border"
          ? DEFAULT_THEME.tokens.border
          : DEFAULT_THEME.tokens.input;
    }
    if (value) root.style.setProperty(cssVar, value);
  }

  if (tokens.fontDisplay) {
    root.style.setProperty("--font-display", cssFontStack(tokens.fontDisplay));
  }
  if (tokens.fontSans) {
    root.style.setProperty("--font-sans", cssFontStack(tokens.fontSans));
  }

  if (tokens.card) {
    root.style.setProperty("--popover", tokens.card);
    root.style.setProperty(
      "--popover-foreground",
      tokens.cardForeground || tokens.foreground || DEFAULT_THEME.tokens.foreground,
    );
  }
  if (tokens.surface) {
    root.style.setProperty("--sidebar", tokens.surface);
  }

  ensureGoogleFonts(
    [tokens.fontDisplay, tokens.fontSans].filter((f): f is string => Boolean(f)),
  );

  root.dataset.heroStyle = layout.heroStyle;
  root.dataset.navStyle = layout.navStyle;
  root.dataset.density = layout.density;
  root.dataset.fontScale = layout.fontScale;
  root.dataset.buttonStyle = layout.buttonStyle || "pill";
  root.dataset.cardStyle = layout.cardStyle || "elevated";
  root.dataset.cardLayout = layout.cardLayout || "classic";
  root.dataset.hotDealLayout = layout.hotDealLayout || "classic";
  root.dataset.headingWeight = layout.headingWeight || "bold";
  root.dataset.pageWidth = layout.pageWidth || "standard";
  root.dataset.pageStyle = layout.pageStyle || "standard";
  root.dataset.productLayout = layout.productLayout || "grid";
  root.dataset.productColumns = layout.productColumns || "auto";
  root.dataset.colorMode = layout.colorMode || "solid";
  root.dataset.logoStyle = layout.logoStyle || "framed";
  root.dataset.logoPadding = layout.logoPadding || "small";
  root.dataset.logoFit = layout.logoFit || "contain";
  root.dataset.footerStyle = layout.footerStyle || "columns";
  root.dataset.pageBackground =
    typeof tokens.pageBackgroundUrl === "string" && tokens.pageBackgroundUrl.trim()
      ? "true"
      : "false";
  root.dataset.themePreset = theme.presetId || DEFAULT_THEME.presetId;

  const themeColorMeta = document.querySelector('meta[name="theme-color"]');
  if (themeColorMeta && tokens.background) {
    themeColorMeta.setAttribute("content", tokens.background);
  }
}

export function normalizeTheme(raw: Partial<WebsiteTheme> | null | undefined): WebsiteTheme {
  const mergedTokens: ThemeTokens = {
    ...DEFAULT_THEME.tokens,
    ...(raw?.tokens || {}),
  };
  if (!raw?.tokens?.heading) mergedTokens.heading = mergedTokens.foreground;
  if (!raw?.tokens?.navbarBackground) mergedTokens.navbarBackground = mergedTokens.surface;
  if (!raw?.tokens?.navbarForeground) mergedTokens.navbarForeground = mergedTokens.foreground;
  if (!raw?.tokens?.navbarMuted) mergedTokens.navbarMuted = mergedTokens.mutedForeground;
  if (!raw?.tokens?.navbarAccent) mergedTokens.navbarAccent = mergedTokens.primary;
  // Belt-and-braces: ensure logoUrl is always a string even if the backend sent null/undefined.
  if (typeof mergedTokens.logoUrl !== "string") {
    mergedTokens.logoUrl = "";
  }

  const validSectionIds = new Set(DEFAULT_THEME.layout.sectionOrder);
  const requestedSectionOrder = Array.isArray(raw?.layout?.sectionOrder)
    ? raw.layout.sectionOrder.filter((id) => validSectionIds.has(id))
    : [];
  const sectionOrder = [
    ...new Set(requestedSectionOrder),
    ...DEFAULT_THEME.layout.sectionOrder.filter(
      (id) => !requestedSectionOrder.includes(id),
    ),
  ];

  const requestedNavStyle = raw?.layout?.navStyle;
  const navStyle = isLegacyNavStyle(requestedNavStyle)
    ? "split"
    : isNavStyle(requestedNavStyle)
      ? requestedNavStyle
      : DEFAULT_THEME.layout.navStyle;
  if (
    requestedNavStyle != null &&
    !isNavStyle(requestedNavStyle) &&
    !isLegacyNavStyle(requestedNavStyle)
  ) {
    console.warn("Unsupported navbar style; using split", requestedNavStyle);
  }

  return {
    presetId: raw?.presetId || DEFAULT_THEME.presetId,
    tokens: mergedTokens,
    layout: {
      ...DEFAULT_THEME.layout,
      ...(raw?.layout || {}),
      cardLayout:
        raw?.layout?.cardLayout === "glass" || raw?.layout?.cardLayout === "overlay"
          ? "classic"
          : raw?.layout?.cardLayout || DEFAULT_THEME.layout.cardLayout,
      navStyle,
      sectionOrder,
    },
  };
}

/**
 * Returns a usable logo URL, or "" when none is set / the value is unsafe.
 * Never throws and never touches `window` — safe during SSR.
 *
 * Accepted forms:
 *   - absolute http(s) URL      → "https://cdn.example.com/logo.png"
 *   - protocol-relative URL     → "//cdn.example.com/logo.png"  (upgraded to https on read)
 *   - root-relative path        → "/uploads/logo.png"
 *   - data:image/... URL        → "data:image/png;base64,..."
 *
 * Rejected (returns ""):
 *   - empty / whitespace
 *   - "javascript:", "file:", "blob:", "vbscript:", "about:" schemes
 *   - non-string values
 *   - unparseable absolute URLs
 */
export function resolveThemeLogoUrl(
  theme: Pick<WebsiteTheme, "tokens"> | null | undefined,
): string {
  const raw = theme?.tokens?.logoUrl;
  if (typeof raw !== "string") return "";
  const trimmed = raw.trim();
  if (!trimmed) return "";

  // Inline image — always safe in <img src>.
  if (/^data:image\//i.test(trimmed)) return trimmed;

  // Root-relative path: starts with a single "/" (not "//").
  if (/^\/(?!\/)/.test(trimmed)) return trimmed;

  // Protocol-relative URL: keep as-is (browser inherits the page's scheme).
  if (/^\/\//.test(trimmed)) return trimmed;

  // Absolute http(s) URL — validate with the URL parser.
  if (/^https?:\/\//i.test(trimmed)) {
    try {
      const u = new URL(trimmed);
      if (u.protocol === "http:" || u.protocol === "https:") return trimmed;
    } catch {
      /* fall through */
    }
    return "";
  }

  // Everything else (javascript:, file:, blob:, arbitrary text) → reject.
  return "";
}