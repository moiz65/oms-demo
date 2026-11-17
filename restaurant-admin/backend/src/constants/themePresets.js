/** Curated website theme packs — single source of truth for seed + API. */

export const THEME_DEFAULT_ID = 'theme_default'

export const FONT_ALLOWLIST = [
  { id: 'Space Grotesk', label: 'Space Grotesk', role: 'display' },
  { id: 'Outfit', label: 'Outfit', role: 'display' },
  { id: 'Sora', label: 'Sora', role: 'display' },
  { id: 'Poppins', label: 'Poppins', role: 'display' },
  { id: 'Playfair Display', label: 'Playfair Display', role: 'display' },
  { id: 'DM Sans', label: 'DM Sans', role: 'both' },
  { id: 'Manrope', label: 'Manrope', role: 'both' },
  { id: 'Nunito Sans', label: 'Nunito Sans', role: 'both' },
  { id: 'Inter', label: 'Inter', role: 'sans' },
  { id: 'Source Sans 3', label: 'Source Sans 3', role: 'sans' },
  { id: 'IBM Plex Sans', label: 'IBM Plex Sans', role: 'sans' },
  { id: 'Lato', label: 'Lato', role: 'sans' },
]

export const HERO_STYLES = ['inset', 'fullBleed', 'framed', 'cinematic', 'compact']
export const NAV_STYLES = ['tall', 'comfortable', 'compact', 'minimal']
export const DENSITIES = ['dense', 'compact', 'comfortable', 'airy', 'spacious']
export const FONT_SCALES = ['xs', 'sm', 'md', 'lg', 'xl', '2xl']
export const BUTTON_STYLES = ['pill', 'soft', 'rounded', 'square', 'sharp']
export const CARD_STYLES = ['elevated', 'soft', 'flat', 'outline', 'glass']
export const HEADING_WEIGHTS = ['regular', 'medium', 'semibold', 'bold', 'black']

const defaultLayoutExtras = {
  buttonStyle: 'pill',
  cardStyle: 'elevated',
  headingWeight: 'bold',
}

const baseDarkChrome = {
  foreground: 'oklch(0.985 0 0)',
  cardForeground: 'oklch(0.985 0 0)',
  primaryForeground: 'oklch(0.985 0 0)',
  secondary: 'oklch(0.22 0.008 17)',
  secondaryForeground: 'oklch(0.985 0 0)',
  muted: 'oklch(0.22 0.008 17)',
  accentForeground: 'oklch(0.985 0 0)',
  destructive: 'oklch(0.62 0.24 27)',
  destructiveForeground: 'oklch(0.985 0 0)',
  border: 'color-mix(in oklab, oklch(0.985 0 0) 12%, transparent)',
  input: 'color-mix(in oklab, oklch(0.985 0 0) 16%, transparent)',
}

/** @type {Record<string, { id: string, name: string, vibe: string, tokens: object, layout: object }>} */
export const THEME_PRESETS = {
  midnight_ember: {
    id: 'midnight_ember',
    name: 'Midnight Ember',
    vibe: 'Night-order energy — vivid red wash on pure black',
    tokens: {
      ...baseDarkChrome,
      primary: 'oklch(0.585 0.245 27)',
      primaryGlow: 'oklch(0.68 0.22 25)',
      background: 'oklch(0.07 0.01 20)',
      backgroundGlow: 'oklch(0.45 0.22 27)',
      surface: 'oklch(0.13 0.02 20)',
      card: 'oklch(0.17 0.025 20)',
      mutedForeground: 'oklch(0.68 0.02 20)',
      accent: 'oklch(0.68 0.22 25)',
      ring: 'oklch(0.585 0.245 27)',
      fontDisplay: 'Space Grotesk',
      fontSans: 'Inter',
      radius: '0.75rem',
    },
    layout: {
      ...defaultLayoutExtras,
      heroStyle: 'inset',
      navStyle: 'tall',
      density: 'comfortable',
      fontScale: 'md',
      buttonStyle: 'pill',
      cardStyle: 'elevated',
      headingWeight: 'bold',
    },
  },
  crimson_lounge: {
    id: 'crimson_lounge',
    name: 'Crimson Lounge',
    vibe: 'Warm burgundy room glow — premium dine-in night',
    tokens: {
      ...baseDarkChrome,
      primary: 'oklch(0.48 0.16 25)',
      primaryGlow: 'oklch(0.58 0.14 28)',
      background: 'oklch(0.11 0.035 35)',
      backgroundGlow: 'oklch(0.38 0.12 30)',
      surface: 'oklch(0.16 0.04 38)',
      card: 'oklch(0.21 0.045 38)',
      mutedForeground: 'oklch(0.72 0.03 40)',
      accent: 'oklch(0.58 0.14 28)',
      ring: 'oklch(0.48 0.16 25)',
      fontDisplay: 'Outfit',
      fontSans: 'Inter',
      radius: '1rem',
    },
    layout: {
      ...defaultLayoutExtras,
      heroStyle: 'inset',
      navStyle: 'tall',
      density: 'comfortable',
      fontScale: 'md',
      buttonStyle: 'rounded',
      cardStyle: 'elevated',
      headingWeight: 'bold',
    },
  },
  charcoal_amber: {
    id: 'charcoal_amber',
    name: 'Charcoal Amber',
    vibe: 'Golden café haze over deep charcoal',
    tokens: {
      ...baseDarkChrome,
      primary: 'oklch(0.72 0.15 70)',
      primaryGlow: 'oklch(0.8 0.12 75)',
      background: 'oklch(0.09 0.03 65)',
      backgroundGlow: 'oklch(0.5 0.12 70)',
      surface: 'oklch(0.14 0.035 65)',
      card: 'oklch(0.19 0.04 65)',
      mutedForeground: 'oklch(0.7 0.04 70)',
      accent: 'oklch(0.8 0.12 75)',
      ring: 'oklch(0.72 0.15 70)',
      primaryForeground: 'oklch(0.15 0.02 60)',
      fontDisplay: 'Space Grotesk',
      fontSans: 'DM Sans',
      radius: '0.85rem',
    },
    layout: {
      ...defaultLayoutExtras,
      heroStyle: 'inset',
      navStyle: 'tall',
      density: 'airy',
      fontScale: 'lg',
      buttonStyle: 'rounded',
      cardStyle: 'outline',
      headingWeight: 'medium',
    },
  },
  ink_rose: {
    id: 'ink_rose',
    name: 'Ink & Rose',
    vibe: 'Cool midnight ink with a soft rose bloom',
    tokens: {
      ...baseDarkChrome,
      primary: 'oklch(0.62 0.14 10)',
      primaryGlow: 'oklch(0.72 0.1 12)',
      background: 'oklch(0.08 0.04 265)',
      backgroundGlow: 'oklch(0.42 0.1 350)',
      surface: 'oklch(0.13 0.045 265)',
      card: 'oklch(0.18 0.05 265)',
      mutedForeground: 'oklch(0.7 0.03 265)',
      accent: 'oklch(0.72 0.1 12)',
      ring: 'oklch(0.62 0.14 10)',
      fontDisplay: 'Outfit',
      fontSans: 'DM Sans',
      radius: '0.7rem',
    },
    layout: {
      ...defaultLayoutExtras,
      heroStyle: 'inset',
      navStyle: 'compact',
      density: 'comfortable',
      fontScale: 'md',
      buttonStyle: 'pill',
      cardStyle: 'flat',
      headingWeight: 'bold',
    },
  },
  neon_spice: {
    id: 'neon_spice',
    name: 'Neon Spice',
    vibe: 'Electric spice glow — delivery-app night mode',
    tokens: {
      ...baseDarkChrome,
      primary: 'oklch(0.62 0.26 35)',
      primaryGlow: 'oklch(0.72 0.22 40)',
      background: 'oklch(0.05 0.025 35)',
      backgroundGlow: 'oklch(0.48 0.22 40)',
      surface: 'oklch(0.1 0.03 35)',
      card: 'oklch(0.15 0.035 35)',
      mutedForeground: 'oklch(0.65 0.03 35)',
      accent: 'oklch(0.72 0.22 40)',
      ring: 'oklch(0.62 0.26 35)',
      fontDisplay: 'Space Grotesk',
      fontSans: 'Inter',
      radius: '0.4rem',
    },
    layout: {
      ...defaultLayoutExtras,
      heroStyle: 'fullBleed',
      navStyle: 'compact',
      density: 'compact',
      fontScale: 'sm',
      buttonStyle: 'square',
      cardStyle: 'elevated',
      headingWeight: 'black',
    },
  },
}

export const DEFAULT_PRESET_ID = 'midnight_ember'

export function listThemePresets() {
  return Object.values(THEME_PRESETS).map((p) => ({
    id: p.id,
    name: p.name,
    vibe: p.vibe,
    tokens: p.tokens,
    layout: p.layout,
    swatches: {
      primary: p.tokens.primary,
      background: p.tokens.background,
      backgroundGlow: p.tokens.backgroundGlow,
      surface: p.tokens.surface,
      accent: p.tokens.accent || p.tokens.primaryGlow,
    },
  }))
}

export function getThemePreset(presetId) {
  return THEME_PRESETS[presetId] || THEME_PRESETS[DEFAULT_PRESET_ID]
}

export function defaultThemeSettings() {
  const preset = getThemePreset(DEFAULT_PRESET_ID)
  return {
    id: THEME_DEFAULT_ID,
    presetId: preset.id,
    tokens: { ...preset.tokens },
    layout: { ...preset.layout },
  }
}
