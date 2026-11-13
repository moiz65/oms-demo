export type ThemeLayout = {
  heroStyle: "inset" | "fullBleed" | "framed" | "cinematic" | "compact" | string;
  navStyle: "tall" | "comfortable" | "compact" | "minimal" | string;
  density: "dense" | "compact" | "comfortable" | "airy" | "spacious" | string;
  fontScale: "xs" | "sm" | "md" | "lg" | "xl" | "2xl" | string;
  buttonStyle: "pill" | "soft" | "rounded" | "square" | "sharp" | string;
  cardStyle: "elevated" | "soft" | "flat" | "outline" | "glass" | string;
  headingWeight: "regular" | "medium" | "semibold" | "bold" | "black" | string;
};

export type ThemeTokens = Record<string, string>;

export type WebsiteTheme = {
  presetId: string;
  tokens: ThemeTokens;
  layout: ThemeLayout;
};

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
    cardForeground: "oklch(0.985 0 0)",
    primaryForeground: "oklch(0.985 0 0)",
    secondary: "oklch(0.22 0.008 17)",
    secondaryForeground: "oklch(0.985 0 0)",
    muted: "oklch(0.22 0.008 17)",
    mutedForeground: "oklch(0.68 0.02 20)",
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
  },
  layout: {
    heroStyle: "inset",
    navStyle: "tall",
    density: "comfortable",
    fontScale: "md",
    buttonStyle: "pill",
    cardStyle: "elevated",
    headingWeight: "bold",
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
  cardForeground: "--card-foreground",
  primaryForeground: "--primary-foreground",
  secondary: "--secondary",
  secondaryForeground: "--secondary-foreground",
  muted: "--muted",
  mutedForeground: "--muted-foreground",
  accent: "--accent",
  accentForeground: "--accent-foreground",
  destructive: "--destructive",
  destructiveForeground: "--destructive-foreground",
  border: "--border",
  input: "--input",
  ring: "--ring",
  radius: "--radius",
};

/** Packaged locally via @fontsource — others load from Google Fonts. */
const LOCAL_FONTS = new Set(["Space Grotesk", "Outfit", "DM Sans", "Inter"]);

function cssFontStack(name: string) {
  return `"${name}", system-ui, sans-serif`;
}

function ensureGoogleFonts(fontNames: string[]) {
  if (typeof document === "undefined") return;
  const needed = [...new Set(fontNames.filter((n) => n && !LOCAL_FONTS.has(n)))];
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
  const tokens = { ...DEFAULT_THEME.tokens, ...(theme.tokens || {}) };
  const layout = { ...DEFAULT_THEME.layout, ...(theme.layout || {}) };

  for (const [key, cssVar] of Object.entries(TOKEN_TO_CSS)) {
    let value = tokens[key];
    // Soften legacy bright white border/input tokens saved from older presets.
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

  // Keep popover / surface-adjacent chrome aligned with themed cards.
  if (tokens.card) {
    root.style.setProperty("--popover", tokens.card);
    root.style.setProperty("--popover-foreground", tokens.cardForeground || tokens.foreground || DEFAULT_THEME.tokens.foreground);
  }
  if (tokens.surface) {
    root.style.setProperty("--sidebar", tokens.surface);
  }

  ensureGoogleFonts([tokens.fontDisplay, tokens.fontSans].filter(Boolean) as string[]);

  root.dataset.heroStyle = layout.heroStyle;
  root.dataset.navStyle = layout.navStyle;
  root.dataset.density = layout.density;
  root.dataset.fontScale = layout.fontScale;
  root.dataset.buttonStyle = layout.buttonStyle || "pill";
  root.dataset.cardStyle = layout.cardStyle || "elevated";
  root.dataset.headingWeight = layout.headingWeight || "bold";
  root.dataset.themePreset = theme.presetId || DEFAULT_THEME.presetId;

  // Keep sticky category bar + section scroll margins aligned with nav height.
  const navOffset =
    layout.navStyle === "minimal"
      ? "4rem"
      : layout.navStyle === "compact"
        ? "4.75rem"
        : layout.navStyle === "comfortable"
          ? "6.25rem"
          : "8.25rem";
  root.style.setProperty("--nav-sticky-offset", navOffset);
  root.style.setProperty("--categories-bar-height", "3.35rem");
  root.style.setProperty(
    "--sticky-stack-offset",
    `calc(${navOffset} + var(--categories-bar-height) + 0.5rem)`,
  );

  const themeColorMeta = document.querySelector('meta[name="theme-color"]');
  if (themeColorMeta && tokens.background) {
    themeColorMeta.setAttribute("content", tokens.background);
  }
}

export function normalizeTheme(raw: Partial<WebsiteTheme> | null | undefined): WebsiteTheme {
  return {
    presetId: raw?.presetId || DEFAULT_THEME.presetId,
    tokens: { ...DEFAULT_THEME.tokens, ...(raw?.tokens || {}) },
    layout: { ...DEFAULT_THEME.layout, ...(raw?.layout || {}) },
  };
}
