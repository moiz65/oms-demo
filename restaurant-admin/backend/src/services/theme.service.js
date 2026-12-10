import {
  BUTTON_STYLES,
  CARD_STYLES,
  CARD_LAYOUTS,
  HOT_DEAL_LAYOUTS,
  DEFAULT_PRESET_ID,
  DENSITIES,
  FONT_ALLOWLIST,
  FONT_SCALES,
  getThemePreset,
  HEADING_WEIGHTS,
  HERO_STYLES,
  listThemePresets,
  NAV_STYLES,
  PAGE_STYLES,
  PAGE_WIDTHS,
  PRODUCT_LAYOUTS,
  PRODUCT_COLUMNS,
  COLOR_MODES,
  LOGO_STYLES,
  LOGO_FITS,
  LOGO_PADDINGS,
  FOOTER_STYLES,
  FOOTER_TOGGLES,
} from '../constants/themePresets.js'
import {
  findThemeSettings,
  upsertThemeSettingsRecord,
} from '../models/theme.model.js'
import { ApiError } from '../utils/response.js'

const FONT_IDS = new Set(FONT_ALLOWLIST.map((f) => f.id))
const SECTION_ORDER = [
  'hero',
  'categories',
  'menuSearch',
  'hotDeals',
  'offers',
  'featuredProducts',
  'reviews',
]
const FOOTER_URL_KEYS = ['footerInstagram', 'footerFacebook', 'footerTiktok', 'footerYoutube']
const FOOTER_TEXT_KEYS = [
  'footerBrand',
  'footerTagline',
  'footerEmail',
  'footerPhone',
  'footerAddress',
  'footerCopyright',
  'footerBackground',
  'footerForeground',
  ...FOOTER_URL_KEYS,
]
const FOOTER_MAX_LENGTH = {
  footerBrand: 80,
  footerTagline: 200,
  footerEmail: 120,
  footerPhone: 40,
  footerAddress: 200,
  footerCopyright: 160,
  footerBackground: 80,
  footerForeground: 80,
}

function pickFooterValue(key, raw) {
  const value = String(raw).trim()
  if (value === '') return ''
  if (FOOTER_URL_KEYS.includes(key)) {
    if (value.length > 300 || !/^https?:\/\/[^\s]+$/i.test(value)) {
      throw new ApiError(400, `${key} must be a valid http(s) URL`)
    }
    return value
  }
  if (value.length > FOOTER_MAX_LENGTH[key]) {
    throw new ApiError(400, `${key} must be at most ${FOOTER_MAX_LENGTH[key]} characters`)
  }
  if (key === 'footerEmail' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) {
    throw new ApiError(400, 'footerEmail must be a valid email address')
  }
  return value
}

const TOKEN_KEYS = [
  'primary',
  'primaryGlow',
  'background',
  'backgroundGlow',
  'surface',
  'card',
  'foreground',
  'heading',
  'cardForeground',
  'primaryForeground',
  'secondary',
  'secondaryForeground',
  'muted',
  'mutedForeground',
  'navbarBackground',
  'navbarForeground',
  'navbarMuted',
  'navbarAccent',
  'logoBackground',
  'logoBorder',
  'logoWidth',
  'logoHeight',
  'heroMaxWidth',
  'heroHeight',
  'heroMobileMaxWidth',
  'heroMobileHeight',
  'footerLogoWidth',
  'footerLogoHeight',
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
  'logoUrl',
  'pageBackgroundUrl',
  'pageBackgroundOpacity',
  ...FOOTER_TEXT_KEYS,
]

function pickTokens(source = {}, fallback = {}) {
  const out = { ...fallback }
  for (const key of TOKEN_KEYS) {
    if (FOOTER_TEXT_KEYS.includes(key)) {
      if (source[key] != null) out[key] = pickFooterValue(key, source[key])
      continue
    }
    if (key === 'logoUrl' || key === 'pageBackgroundUrl') {
      if (source[key] != null) out[key] = String(source[key]).trim()
      continue
    }
    if (['heroMaxWidth', 'heroHeight', 'heroMobileMaxWidth', 'heroMobileHeight'].includes(key)) {
      if (source[key] != null) {
        const value = String(source[key]).trim()
        const match = /^(\d+)px$/.exec(value)
        const isWidth = key === 'heroMaxWidth' || key === 'heroMobileMaxWidth'
        const min = isWidth ? 320 : 120
        const max = key === 'heroMobileMaxWidth' ? 640 : isWidth ? 2560 : 1000
        if (value && (!match || Number(match[1]) < min || Number(match[1]) > max)) {
          throw new ApiError(400, `${key} must be between ${min}px and ${max}px`)
        }
        out[key] = value
      }
      continue
    }
    if (key === 'footerLogoWidth' || key === 'footerLogoHeight') {
      if (source[key] != null) {
        const value = String(source[key]).trim()
        if (value && !/^\d{1,5}(?:\.\d+)?(?:%|px|rem|em|vh)$/.test(value)) {
          throw new ApiError(400, `${key} must use %, px, rem, em, or vh`)
        }
        out[key] = value
      }
      continue
    }
    for (const key of ['logoWidth', 'logoHeight']) {
      if (
        out[key] != null &&
        !/^(auto|\d{1,5}(?:\.\d+)?(?:%|px|rem|em|vh))$/.test(String(out[key]))
      ) {
        throw new ApiError(400, `${key} must use %, px, rem, em, vh, or auto`)
      }
    }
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
  if (out.pageBackgroundOpacity != null) {
    const opacity = Number(out.pageBackgroundOpacity)
    if (!Number.isFinite(opacity) || opacity < 0 || opacity > 100) {
      throw new ApiError(400, 'pageBackgroundOpacity must be between 0 and 100')
    }
    out.pageBackgroundOpacity = String(Math.round(opacity))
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

function pickSectionOrder(value, fallback = SECTION_ORDER) {
  const requested = Array.isArray(value) ? value : fallback
  const valid = requested.filter((id) => SECTION_ORDER.includes(id))
  const unique = [...new Set(valid)]
  return [...unique, ...SECTION_ORDER.filter((id) => !unique.includes(id))]
}

function pickLayout(source = {}, fallback = {}) {
  const layout = { ...fallback }
  pickEnum(source, 'heroStyle', HERO_STYLES, layout)
  const navStyle = ['tall', 'comfortable', 'compact', 'minimal'].includes(source.navStyle)
    ? 'split'
    : source.navStyle
  pickEnum({ navStyle }, 'navStyle', NAV_STYLES, layout)
  pickEnum(source, 'density', DENSITIES, layout)
  pickEnum(source, 'fontScale', FONT_SCALES, layout)
  pickEnum(source, 'buttonStyle', BUTTON_STYLES, layout)
  pickEnum(source, 'cardStyle', CARD_STYLES, layout)
  pickEnum(source, 'cardLayout', CARD_LAYOUTS, layout)
  pickEnum(source, 'hotDealLayout', HOT_DEAL_LAYOUTS, layout)
  pickEnum(source, 'headingWeight', HEADING_WEIGHTS, layout)
  pickEnum(source, 'pageWidth', PAGE_WIDTHS, layout)
  pickEnum(source, 'pageStyle', PAGE_STYLES, layout)
  pickEnum(source, 'productLayout', PRODUCT_LAYOUTS, layout)
  pickEnum(source, 'productColumns', PRODUCT_COLUMNS, layout)
  pickEnum(source, 'colorMode', COLOR_MODES, layout)
  pickEnum(source, 'logoStyle', LOGO_STYLES, layout)
  pickEnum(source, 'logoPadding', LOGO_PADDINGS, layout)
  pickEnum(source, 'logoFit', LOGO_FITS, layout)
  pickEnum(source, 'footerLogoStyle', LOGO_STYLES, layout)
  pickEnum(source, 'footerLogoPadding', LOGO_PADDINGS, layout)
  pickEnum(source, 'footerLogoFit', LOGO_FITS, layout)
  pickEnum(source, 'footerStyle', FOOTER_STYLES, layout)
  for (const key of ['footerLogo', 'footerLinks', 'footerContact', 'footerSocial']) {
    pickEnum(source, key, FOOTER_TOGGLES, layout)
  }
  layout.sectionOrder = pickSectionOrder(source.sectionOrder, fallback.sectionOrder)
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
      cardLayouts: CARD_LAYOUTS,
      hotDealLayouts: HOT_DEAL_LAYOUTS,
      headingWeights: HEADING_WEIGHTS,
      pageWidths: PAGE_WIDTHS,
      pageStyles: PAGE_STYLES,
      productLayouts: PRODUCT_LAYOUTS,
      productColumns: PRODUCT_COLUMNS,
      colorModes: COLOR_MODES,
      logoStyles: LOGO_STYLES,
      logoFits: LOGO_FITS,
      logoPaddings: LOGO_PADDINGS,
      footerStyles: FOOTER_STYLES,
      footerToggles: FOOTER_TOGGLES,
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
    if (known) {
      const preset = getThemePreset(requested)
      presetId = preset.id
      if (applyingPresetOnly) {
        const keptFooter = Object.fromEntries(
          FOOTER_TEXT_KEYS.filter((k) => tokens[k] != null).map((k) => [k, tokens[k]]),
        )
        tokens = { ...preset.tokens, ...keptFooter }
        layout = { ...preset.layout }
      }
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
      cardLayouts: CARD_LAYOUTS,
      hotDealLayouts: HOT_DEAL_LAYOUTS,
      headingWeights: HEADING_WEIGHTS,
      pageWidths: PAGE_WIDTHS,
      pageStyles: PAGE_STYLES,
      productLayouts: PRODUCT_LAYOUTS,
      productColumns: PRODUCT_COLUMNS,
      colorModes: COLOR_MODES,
      logoStyles: LOGO_STYLES,
      logoFits: LOGO_FITS,
      logoPaddings: LOGO_PADDINGS,
      footerStyles: FOOTER_STYLES,
      footerToggles: FOOTER_TOGGLES,
    },
  }
}
