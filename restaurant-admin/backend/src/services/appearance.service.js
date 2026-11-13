import {
  findAppearanceSettings,
  saveAppearanceSettings,
} from '../models/appearance.model.js'
import { ApiError } from '../utils/response.js'

const PALETTE_KEYS = new Set([
  'background',
  'text',
  'heading',
  'card',
  'cardText',
  'primary',
  'primaryText',
  'secondary',
  'secondaryText',
  'accent',
  'accentText',
  'muted',
  'mutedText',
  'destructive',
  'border',
  'sidebar',
  'sidebarText',
  'chart2',
  'chart3',
  'chart4',
])

const WEBSITE_THEME_KEYS = {
  background: { variable: 'background', palette: 'background' },
  foreground: { variable: 'foreground', palette: 'text' },
  heading: { variable: 'heading', palette: 'heading' },
  surface: { variable: 'surface', palette: 'card' },
  card: { variable: 'card', palette: 'card' },
  cardForeground: { variable: 'cardForeground', palette: 'cardText' },
  popover: { variable: 'popover', palette: 'card' },
  popoverForeground: { variable: 'popoverForeground', palette: 'cardText' },
  primary: { variable: 'primary', palette: 'primary' },
  primaryGlow: { variable: 'primaryGlow', palette: 'accent' },
  primaryForeground: { variable: 'primaryForeground', palette: 'primaryText' },
  secondary: { variable: 'secondary', palette: 'secondary' },
  secondaryForeground: { variable: 'secondaryForeground', palette: 'secondaryText' },
  muted: { variable: 'muted', palette: 'muted' },
  mutedForeground: { variable: 'mutedForeground', palette: 'mutedText' },
  accent: { variable: 'accent', palette: 'accent' },
  accentForeground: { variable: 'accentForeground', palette: 'accentText' },
  destructive: { variable: 'destructive', palette: 'destructive' },
  destructiveForeground: { variable: 'destructiveForeground', palette: 'primaryText' },
  border: { variable: 'border', palette: 'border' },
  input: { variable: 'input', palette: 'border' },
  ring: { variable: 'ring', palette: 'primary' },
}

export async function getAppearanceSettings() {
  return findAppearanceSettings()
}

export async function updateAppearanceSettings(payload) {
  const darkPalette = payload?.darkPalette
  if (!darkPalette || typeof darkPalette !== 'object' || Array.isArray(darkPalette)) {
    throw new ApiError(400, 'A dark color palette is required')
  }

  for (const [key, value] of Object.entries(darkPalette)) {
    if (!PALETTE_KEYS.has(key) || typeof value !== 'string' || !/^#[\da-f]{6}$/i.test(value)) {
      throw new ApiError(400, `Invalid appearance color: ${key}`)
    }
  }

  return saveAppearanceSettings(darkPalette)
}

export async function getPublicWebsiteTheme() {
  const settings = await findAppearanceSettings()
  const theme = {}
  for (const [key, mapping] of Object.entries(WEBSITE_THEME_KEYS)) {
    const color = settings.darkPalette[mapping.palette]
    if (color) theme[mapping.variable] = color
  }
  return theme
}
