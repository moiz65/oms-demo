import {
  BUTTON_STYLES,
  CARD_STYLES,
  DEFAULT_PRESET_ID,
  DENSITIES,
  FONT_ALLOWLIST,
  FONT_SCALES,
  getThemePreset,
  HEADING_WEIGHTS,
  HERO_STYLES,
  listThemePresets,
  NAV_STYLES,
} from '../constants/themePresets.js'
import {
  findThemeSettings,
  upsertThemeSettingsRecord,
} from '../models/theme.model.js'
import { ApiError } from '../utils/response.js'

const FONT_IDS = new Set(FONT_ALLOWLIST.map((f) => f.id))

const TOKEN_KEYS = [
  'primary',
  'primaryGlow',
  'background',
  'backgroundGlow',
  'surface',
  'card',
  'foreground',
  'cardForeground',
  'primaryForeground',
  'secondary',
  'secondaryForeground',
  'muted',
  'mutedForeground',
  'accent',
  'accentForeground',
  'destructive',
  'destructiveForeground',
  'border',
  'input',
  'ring',
  'fontDisplay',
  'fontSans',
  'radius',
]

function pickTokens(source = {}, fallback = {}) {
  const out = { ...fallback }
  for (const key of TOKEN_KEYS) {
    if (source[key] != null && String(source[key]).trim() !== '') {
      out[key] = String(source[key]).trim()
    }
  }
  if (out.fontDisplay && !FONT_IDS.has(out.fontDisplay)) {
    throw new ApiError(400, `Unsupported display font: ${out.fontDisplay}`)
  }
  if (out.fontSans && !FONT_IDS.has(out.fontSans)) {
    throw new ApiError(400, `Unsupported body font: ${out.fontSans}`)
  }
  return out
}

function pickEnum(source, key, allowed, layout, label) {
  if (source[key] == null) return
  if (!allowed.includes(source[key])) {
    throw new ApiError(400, `${label || key} must be one of: ${allowed.join(', ')}`)
  }
  layout[key] = source[key]
}

function pickLayout(source = {}, fallback = {}) {
  const layout = { ...fallback }
  pickEnum(source, 'heroStyle', HERO_STYLES, layout)
  pickEnum(source, 'navStyle', NAV_STYLES, layout)
  pickEnum(source, 'density', DENSITIES, layout)
  pickEnum(source, 'fontScale', FONT_SCALES, layout)
  pickEnum(source, 'buttonStyle', BUTTON_STYLES, layout)
  pickEnum(source, 'cardStyle', CARD_STYLES, layout)
  pickEnum(source, 'headingWeight', HEADING_WEIGHTS, layout)
  return layout
}

export async function getThemeSettings() {
  const settings = await findThemeSettings()
  return {
    ...settings,
    presets: listThemePresets(),
    fontAllowlist: FONT_ALLOWLIST,
    options: {
      heroStyles: HERO_STYLES,
      navStyles: NAV_STYLES,
      densities: DENSITIES,
      fontScales: FONT_SCALES,
      buttonStyles: BUTTON_STYLES,
      cardStyles: CARD_STYLES,
      headingWeights: HEADING_WEIGHTS,
    },
  }
}

export async function getPublicTheme() {
  const settings = await findThemeSettings()
  return {
    presetId: settings.presetId,
    tokens: settings.tokens,
    layout: settings.layout,
  }
}

/**
 * PATCH body:
 * - { presetId } → apply full preset pack
 * - { tokens?, layout?, presetId? } → fine-tune (keeps presetId unless provided)
 */
export async function updateThemeSettings(body = {}) {
  const existing = await findThemeSettings()
  let presetId = existing.presetId || DEFAULT_PRESET_ID
  let tokens = { ...existing.tokens }
  let layout = { ...existing.layout }

  const applyingPresetOnly =
    body.presetId != null &&
    body.tokens === undefined &&
    body.layout === undefined

  if (body.presetId != null) {
    const requested = String(body.presetId)
    const known = listThemePresets().some((p) => p.id === requested)
    if (!known) throw new ApiError(400, 'Unknown theme preset')
    const preset = getThemePreset(requested)
    presetId = preset.id
    if (applyingPresetOnly) {
      tokens = { ...preset.tokens }
      layout = { ...preset.layout }
    }
  }

  if (body.tokens !== undefined) {
    const base = applyingPresetOnly ? tokens : { ...getThemePreset(presetId).tokens, ...tokens }
    tokens = pickTokens(body.tokens, base)
  }

  if (body.layout !== undefined) {
    const base = applyingPresetOnly ? layout : { ...getThemePreset(presetId).layout, ...layout }
    layout = pickLayout(body.layout, base)
  }

  // Ensure fonts always valid against allowlist
  tokens = pickTokens(tokens, getThemePreset(presetId).tokens)
  layout = pickLayout(layout, getThemePreset(presetId).layout)

  const saved = await upsertThemeSettingsRecord({ presetId, tokens, layout })
  return {
    ...saved,
    presets: listThemePresets(),
    fontAllowlist: FONT_ALLOWLIST,
    options: {
      heroStyles: HERO_STYLES,
      navStyles: NAV_STYLES,
      densities: DENSITIES,
      fontScales: FONT_SCALES,
      buttonStyles: BUTTON_STYLES,
      cardStyles: CARD_STYLES,
      headingWeights: HEADING_WEIGHTS,
    },
  }
}
