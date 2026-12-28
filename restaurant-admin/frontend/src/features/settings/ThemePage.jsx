import { useEffect, useMemo, useRef, useState } from 'react'
import { toast } from 'sonner'
import {
  ArrowDown,
  ArrowUp,
  Beef,
  Cake,
  Check,
  Coffee,
  CupSoda,
  ExternalLink,
  Flame,
  IceCreamCone,
  LayoutGrid,
  Loader2,
  Monitor,
  PanelBottom,
  Palette,
  Pizza,
  RefreshCw,
  RotateCcw,
  Salad,
  Sandwich,
  SlidersHorizontal,
  Smartphone,
  Soup,
  Sparkles,
  Type,
  Upload,
  Utensils,
} from 'lucide-react'
import { PageHeader } from '@/components/shared/PageHeader'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Badge } from '@/components/ui/badge'
import { Separator } from '@/components/ui/separator'
import { ConfirmDialog } from '@/components/shared/ConfirmDialog'
import { useAppDispatch, useAppSelector } from '@/store/hooks'
import { selectAuth, selectSelectedBranchId } from '@/store/selectors'
import { updateCategory } from '@/store/slices/categoriesSlice'
import { fetchCatalogCategories, fetchThemeSettings, resolveMediaUrl, updateCategoryRequest, updateThemeSettings, uploadCatalogImage } from '@/lib/api'
import { apiBranchParams } from '@/lib/branches'
import { usePermission } from '@/hooks/usePermission'
import { cn } from '@/lib/utils'
import { LayoutGallery } from '@/components/theme/LayoutGallery'
import { resolveActivePresetId, toServerPresetId, withModernThemes } from '@/components/theme/modernThemes'
import { getBannerLayout, stageCategoryBanner } from '@/lib/categoryBannerDrafts'

const WEBSITE_URL = (import.meta.env.VITE_WEBSITE_URL || 'http://localhost:8080').replace(/\/$/, '')
const PREVIEW_MESSAGE = 'restaurant-theme-preview'
const PREVIEW_READY_MESSAGE = 'restaurant-theme-preview-ready'
const PREVIEW_REQUEST_MESSAGE = 'restaurant-theme-preview-request'
const RELOAD_DEBOUNCE_MS = 250
const CATEGORY_BANNER_ICONS = [
  { value: 'utensils', label: 'Utensils', Icon: Utensils },
  { value: 'sparkles', label: 'Sparkles', Icon: Sparkles },
  { value: 'flame', label: 'Flame', Icon: Flame },
  { value: 'coffee', label: 'Coffee', Icon: Coffee },
  { value: 'cake', label: 'Cake', Icon: Cake },
  { value: 'pizza', label: 'Pizza', Icon: Pizza },
  { value: 'beef', label: 'Burger', Icon: Beef },
  { value: 'sandwich', label: 'Sandwich', Icon: Sandwich },
  { value: 'soup', label: 'Soup', Icon: Soup },
  { value: 'salad', label: 'Salad', Icon: Salad },
  { value: 'ice-cream', label: 'Ice cream', Icon: IceCreamCone },
  { value: 'drink', label: 'Drink', Icon: CupSoda },
  { value: 'none', label: 'No icon', Icon: null },
]

const emptyTokens = {
  primary: '',
  primaryGlow: '',
  background: '',
  backgroundGlow: '',
  surface: '',
  card: '',
  foreground: '',
  heading: '',
  mutedForeground: '',
  navbarBackground: '',
  navbarForeground: '',
  navbarMuted: '',
  navbarAccent: '',
  border: '',
  ring: '',
  fontDisplay: 'Space Grotesk',
  fontSans: 'Inter',
  radius: '0.75rem',
  logoUrl: '',
  pageBackgroundUrl: '',
  pageBackgroundOpacity: '25',
  logoBackground: '',
  logoBorder: '',
  logoWidth: '3.75rem',
  logoHeight: '3.75rem',
  heroMaxWidth: '',
  heroHeight: '',
  heroMobileMaxWidth: '',
  heroMobileHeight: '',
  footerLogoWidth: '',
  footerLogoHeight: '',
  footerBrand: '',
  footerTagline: '',
  footerEmail: '',
  footerPhone: '',
  footerAddress: '',
  footerCopyright: '',
  footerInstagram: '',
  footerFacebook: '',
  footerTiktok: '',
  footerYoutube: '',
  footerBackground: '',
  footerForeground: '',
}

const emptyLayout = {
  footerStyle: 'columns',
  footerLogo: 'show',
  footerLogoStyle: 'framed',
  footerLogoPadding: 'small',
  footerLogoFit: 'contain',
  footerLinks: 'show',
  footerContact: 'show',
  footerSocial: 'show',
  sectionOrder: ['hero', 'categories', 'menuSearch', 'hotDeals', 'offers', 'featuredProducts', 'reviews'],
  heroStyle: 'inset',
  navStyle: 'split',
  density: 'comfortable',
  fontScale: 'md',
  buttonStyle: 'pill',
  cardStyle: 'elevated',
  cardLayout: 'classic',
  hotDealLayout: 'classic',
  headingWeight: 'bold',
  pageWidth: 'standard',
  pageStyle: 'standard',
  productLayout: 'grid',
  productColumns: 'auto',
  colorMode: 'solid',
  logoStyle: 'framed',
  logoPadding: 'small',
  logoFit: 'contain',
}

const SECTION_ORDER_OPTIONS = [
  { id: 'hero', label: 'Hero banner' },
  { id: 'categories', label: 'Categories' },
  { id: 'menuSearch', label: 'Menu search' },
  { id: 'hotDeals', label: 'Hot deals' },
  { id: 'offers', label: 'Offers' },
  { id: 'featuredProducts', label: 'Featured products' },
  { id: 'reviews', label: 'Reviews' },
]

const FONT_SCALE_LABELS = {
  xs: 'Extra small', sm: 'Small', md: 'Medium', lg: 'Large', xl: 'Extra large', '2xl': 'Huge',
}
const BUTTON_STYLE_LABELS = { pill: 'Pill', soft: 'Soft pill', rounded: 'Rounded', square: 'Square', sharp: 'Sharp' }
const CARD_STYLE_LABELS = { elevated: 'Elevated', soft: 'Soft shadow', flat: 'Flat', outline: 'Outline', glass: 'Glass' }
const CARD_LAYOUT_LABELS = {
  classic: 'Classic stacked',
  split: 'Split media',
  compact: 'Compact tile',
  list: 'Horizontal list',
  minimal: 'Minimal',
  banner: 'Featured banner',
  round: 'Round media',
  mini: 'Dense row',
}
const HOT_DEAL_LAYOUT_LABELS = {
  classic: 'Classic cards',
  split: 'Split feature',
  overlay: 'Image overlay',
  compact: 'Compact grid',
  banner: 'Wide banners',
}
const HEADING_WEIGHT_LABELS = { regular: 'Regular', medium: 'Medium', semibold: 'Semibold', bold: 'Bold', black: 'Extra bold' }
const DENSITY_LABELS = { dense: 'Dense', compact: 'Compact', comfortable: 'Comfortable', airy: 'Airy', spacious: 'Spacious' }
const HERO_STYLE_LABELS = {
  inset: 'Inset rounded',
  fullBleed: 'Edge-to-edge',
  framed: 'Framed spotlight',
  cinematic: 'Cinematic wide',
  compact: 'Compact banner',
}
const NAV_STYLE_LABELS = {
  split: 'Diagonal split header',
  centered: 'Magazine centered',
  sidebar: 'Vertical side rail',
  pill: 'Floating bottom pill',
}
const PAGE_WIDTH_LABELS = { compact: 'Compact', standard: 'Standard', wide: 'Wide', full: 'Edge to edge' }
const PAGE_STYLE_LABELS = { standard: 'Balanced', editorial: 'Editorial', immersive: 'Immersive glow', minimal: 'Minimal' }
const PRODUCT_LAYOUT_LABELS = { grid: 'Standard grid', compact: 'Compact grid', list: 'List rows' }
const PRODUCT_COLUMN_LABELS = { auto: 'Automatic', '2': '2 columns', '3': '3 columns', '4': '4 columns' }
const COLOR_MODE_LABELS = { solid: 'Solid colors', gradient: 'Brand gradients' }
const LOGO_STYLE_LABELS = { framed: 'Framed', soft: 'Soft panel', bare: 'Bare logo', circle: 'Circle badge' }
const LOGO_PADDING_LABELS = { none: 'None', small: 'Small', medium: 'Medium' }
const LOGO_FIT_LABELS = { auto: 'Auto (original)', contain: 'Contain', cover: 'Cover' }
const LOGO_UNITS = ['%', 'px', 'rem', 'em', 'vh']
const FOOTER_STYLE_LABELS = { columns: 'Columns', centered: 'Centered', minimal: 'Minimal' }
const FOOTER_TEXT_FIELDS = [
  { key: 'footerBrand', label: 'Footer title', placeholder: 'Defaults to restaurant name', max: 80 },
  { key: 'footerTagline', label: 'Tagline', placeholder: 'Order online · Fresh · Fast', max: 200 },
  { key: 'footerPhone', label: 'Phone', placeholder: 'Defaults to Order Tracking phone', max: 40 },
  { key: 'footerEmail', label: 'Email', placeholder: 'Defaults to support email', max: 120 },
  { key: 'footerAddress', label: 'Address', placeholder: 'Defaults to Order Tracking address', max: 200 },
  { key: 'footerCopyright', label: 'Copyright line', placeholder: '© 2025 Your Brand. All rights reserved.', max: 160 },
]
const FOOTER_SOCIAL_FIELDS = [
  { key: 'footerInstagram', label: 'Instagram URL' },
  { key: 'footerFacebook', label: 'Facebook URL' },
  { key: 'footerTiktok', label: 'TikTok URL' },
  { key: 'footerYoutube', label: 'YouTube URL' },
]
const FOOTER_TOGGLES = [
  { key: 'footerLogo', label: 'Logo' },
  { key: 'footerLinks', label: 'Explore links' },
  { key: 'footerContact', label: 'Contact info' },
  { key: 'footerSocial', label: 'Social icons' },
]

// Brand identity that theme/layout presets and Reset must never overwrite
const BRAND_TOKEN_KEYS = ['logoUrl', 'logoWidth', 'logoHeight', 'logoBackground', 'logoBorder', 'pageBackgroundUrl', 'pageBackgroundOpacity']
const BRAND_LAYOUT_KEYS = ['logoStyle', 'logoPadding', 'logoFit']

function pickKeys(source, keys) {
  return Object.fromEntries(keys.filter((key) => source[key] !== undefined).map((key) => [key, source[key]]))
}

function splitLogoSize(value, fallback = '3.75rem') {
  const match = String(value || fallback).match(/^(\d{1,5}(?:\.\d+)?)(%|px|rem|em|vh)$/)
  return match ? { value: Number(match[1]), unit: match[2] } : { value: 3.75, unit: 'rem' }
}
const RADIUS_OPTIONS = [
  { value: '0.2rem', label: 'Extra sharp' },
  { value: '0.35rem', label: 'Sharp' },
  { value: '0.55rem', label: 'Subtle' },
  { value: '0.7rem', label: 'Soft' },
  { value: '1rem', label: 'Round' },
  { value: '1.35rem', label: 'Extra round' },
  { value: '1.75rem', label: 'Bubble' },
]

const DEFAULT_PRESETS = [
  {
    id: 'midnight_ember', name: 'Midnight Ember', vibe: 'Dark, bold, high-contrast red and charcoal.',
    tokens: { background: '#0a0a0a', backgroundGlow: '#331111', primary: '#e11d48', primaryGlow: '#f43f5e', surface: '#171717', card: '#262626', foreground: '#fafafa', mutedForeground: '#a3a3a3', radius: '0.75rem', logoUrl: '' },
    layout: { heroStyle: 'inset', navStyle: 'split', density: 'comfortable', fontScale: 'md', buttonStyle: 'pill', cardStyle: 'elevated', headingWeight: 'bold' },
    swatches: { background: '#0a0a0a', backgroundGlow: '#331111', primary: '#e11d48', surface: '#171717' },
  },
  {
    id: 'coastal_breeze', name: 'Coastal Breeze', vibe: 'Airy, light, and clean with soft blues.',
    tokens: { background: '#f8fafc', backgroundGlow: '#e0f2fe', primary: '#0284c7', primaryGlow: '#38bdf8', surface: '#ffffff', card: '#ffffff', foreground: '#0f172a', mutedForeground: '#64748b', radius: '1rem', logoUrl: '' },
    layout: { heroStyle: 'fullBleed', navStyle: 'split', density: 'airy', fontScale: 'lg', buttonStyle: 'rounded', cardStyle: 'soft', headingWeight: 'medium' },
    swatches: { background: '#f8fafc', backgroundGlow: '#e0f2fe', primary: '#0284c7', surface: '#ffffff' },
  },
  {
    id: 'warm_bistro', name: 'Warm Bistro', vibe: 'Cozy, inviting, with warm wood and amber tones.',
    tokens: { background: '#fffbeb', backgroundGlow: '#fef3c7', primary: '#d97706', primaryGlow: '#fbbf24', surface: '#fef3c7', card: '#ffffff', foreground: '#451a03', mutedForeground: '#78716c', radius: '0.5rem', logoUrl: '' },
    layout: { heroStyle: 'framed', navStyle: 'split', density: 'spacious', fontScale: 'md', buttonStyle: 'sharp', cardStyle: 'outline', headingWeight: 'semibold' },
    swatches: { background: '#fffbeb', backgroundGlow: '#fef3c7', primary: '#d97706', surface: '#fef3c7' },
  },
  {
    id: 'mint_modern', name: 'Mint Modern', vibe: 'Fresh, modern, and bright with neon accents.',
    tokens: { background: '#ffffff', backgroundGlow: '#ccfbf1', primary: '#0d9488', primaryGlow: '#2dd4bf', surface: '#f3f4f6', card: '#ffffff', foreground: '#111827', mutedForeground: '#6b7280', radius: '1.5rem', logoUrl: '' },
    layout: { heroStyle: 'cinematic', navStyle: 'split', density: 'dense', fontScale: 'sm', buttonStyle: 'soft', cardStyle: 'glass', headingWeight: 'regular' },
    swatches: { background: '#ffffff', backgroundGlow: '#ccfbf1', primary: '#0d9488', surface: '#f3f4f6' },
  },
  {
    id: 'royal_night', name: 'Royal Night', vibe: 'Deep, luxurious purples with a premium feel.',
    tokens: { background: '#171717', backgroundGlow: '#2e1065', primary: '#8b5cf6', primaryGlow: '#a78bfa', surface: '#262626', card: '#171717', foreground: '#f5f3ff', mutedForeground: '#a1a1aa', radius: '0.35rem', logoUrl: '' },
    layout: { heroStyle: 'compact', navStyle: 'split', density: 'comfortable', fontScale: 'lg', buttonStyle: 'square', cardStyle: 'flat', headingWeight: 'black' },
    swatches: { background: '#171717', backgroundGlow: '#2e1065', primary: '#8b5cf6', surface: '#262626' },
  },
  {
    id: 'matcha_zen', name: 'Matcha Zen', vibe: 'Calm, organic matcha greens with earthy tones.',
    tokens: { background: '#f2f7f2', backgroundGlow: '#d1e8d1', primary: '#2e7d32', primaryGlow: '#4caf50', surface: '#ffffff', card: '#ffffff', foreground: '#1b5e20', mutedForeground: '#558b2f', radius: '0.55rem', logoUrl: '' },
    layout: { heroStyle: 'framed', navStyle: 'split', density: 'airy', fontScale: 'md', buttonStyle: 'rounded', cardStyle: 'soft', headingWeight: 'semibold' },
    swatches: { background: '#f2f7f2', backgroundGlow: '#d1e8d1', primary: '#2e7d32', surface: '#ffffff' },
  },
  {
    id: 'sunset_peach', name: 'Sunset Peach', vibe: 'Warm, vibrant peach and coral gradients.',
    tokens: { background: '#fff5f5', backgroundGlow: '#fed7d7', primary: '#e53e3e', primaryGlow: '#fc8181', surface: '#ffffff', card: '#ffffff', foreground: '#2d3748', mutedForeground: '#718096', radius: '1.35rem', logoUrl: '' },
    layout: { heroStyle: 'fullBleed', navStyle: 'split', density: 'comfortable', fontScale: 'lg', buttonStyle: 'pill', cardStyle: 'elevated', headingWeight: 'bold' },
    swatches: { background: '#fff5f5', backgroundGlow: '#fed7d7', primary: '#e53e3e', surface: '#ffffff' },
  },
  {
    id: 'monochrome', name: 'Minimal Mono', vibe: 'Stark, brutalist, and ultra-minimal black & white.',
    tokens: { background: '#ffffff', backgroundGlow: '#f5f5f5', primary: '#000000', primaryGlow: '#333333', surface: '#fafafa', card: '#ffffff', foreground: '#000000', mutedForeground: '#737373', radius: '0.2rem', logoUrl: '' },
    layout: { heroStyle: 'compact', navStyle: 'split', density: 'dense', fontScale: 'sm', buttonStyle: 'sharp', cardStyle: 'outline', headingWeight: 'black' },
    swatches: { background: '#ffffff', backgroundGlow: '#f5f5f5', primary: '#000000', surface: '#fafafa' },
  },
  {
    id: 'ocean_depth', name: 'Ocean Depth', vibe: 'Immersive deep sea blues and vibrant cyan.',
    tokens: { background: '#041a2f', backgroundGlow: '#082f49', primary: '#06b6d4', primaryGlow: '#22d3ee', surface: '#0c4a6e', card: '#0a3a56', foreground: '#f0f9ff', mutedForeground: '#7dd3fc', radius: '0.7rem', logoUrl: '' },
    layout: { heroStyle: 'cinematic', navStyle: 'split', density: 'spacious', fontScale: 'xl', buttonStyle: 'rounded', cardStyle: 'glass', headingWeight: 'bold' },
    swatches: { background: '#041a2f', backgroundGlow: '#082f49', primary: '#06b6d4', surface: '#0c4a6e' },
  },
  {
    id: 'lavender_dream', name: 'Lavender Dream', vibe: 'Soft, dreamy pastels with a gentle purple hue.',
    tokens: { background: '#faf5ff', backgroundGlow: '#f3e8ff', primary: '#9333ea', primaryGlow: '#c084fc', surface: '#ffffff', card: '#ffffff', foreground: '#3b0764', mutedForeground: '#7e22ce', radius: '1.75rem', logoUrl: '' },
    layout: { heroStyle: 'inset', navStyle: 'split', density: 'airy', fontScale: 'lg', buttonStyle: 'soft', cardStyle: 'elevated', headingWeight: 'medium' },
    swatches: { background: '#faf5ff', backgroundGlow: '#f3e8ff', primary: '#9333ea', surface: '#ffffff' },
  },
]

const DEFAULT_OPTIONS = {
  heroStyles: Object.keys(HERO_STYLE_LABELS),
  navStyles: Object.keys(NAV_STYLE_LABELS),
  densities: Object.keys(DENSITY_LABELS),
  fontScales: Object.keys(FONT_SCALE_LABELS),
  buttonStyles: Object.keys(BUTTON_STYLE_LABELS),
  cardStyles: Object.keys(CARD_STYLE_LABELS),
  cardLayouts: Object.keys(CARD_LAYOUT_LABELS),
  hotDealLayouts: Object.keys(HOT_DEAL_LAYOUT_LABELS),
  headingWeights: Object.keys(HEADING_WEIGHT_LABELS),
  pageWidths: Object.keys(PAGE_WIDTH_LABELS),
  pageStyles: Object.keys(PAGE_STYLE_LABELS),
  productLayouts: Object.keys(PRODUCT_LAYOUT_LABELS),
  productColumns: Object.keys(PRODUCT_COLUMN_LABELS),
  colorModes: Object.keys(COLOR_MODE_LABELS),
  logoStyles: Object.keys(LOGO_STYLE_LABELS),
  logoFits: Object.keys(LOGO_FIT_LABELS),
  logoPaddings: Object.keys(LOGO_PADDING_LABELS),
  footerStyles: Object.keys(FOOTER_STYLE_LABELS),
}

function stableStringify(value) {
  return JSON.stringify(value, (_key, item) => {
    if (!item || typeof item !== 'object' || Array.isArray(item)) return item
    return Object.fromEntries(Object.keys(item).sort().map((key) => [key, item[key]]))
  })
}

function preserveChanges(saved, before, current) {
  const result = { ...saved }
  for (const key of new Set([...Object.keys(before), ...Object.keys(current)])) {
    if (stableStringify(before[key]) !== stableStringify(current[key])) {
      if (Object.hasOwn(current, key)) result[key] = current[key]
      else delete result[key]
    }
  }
  return result
}

function mergeLayout(layout) {
  const merged = { ...emptyLayout, ...(layout || {}) }
  if (merged.cardLayout === 'glass' || merged.cardLayout === 'overlay') merged.cardLayout = 'classic'
  if (!Object.prototype.hasOwnProperty.call(NAV_STYLE_LABELS, merged.navStyle)) merged.navStyle = 'split'
  return { ...merged, sectionOrder: normalizeSectionOrder(merged.sectionOrder) }
}

function normalizeSectionOrder(value) {
  const validIds = new Set(SECTION_ORDER_OPTIONS.map((section) => section.id))
  const requested = Array.isArray(value) ? value.filter((id) => validIds.has(id)) : []
  const unique = [...new Set(requested)]
  const completeOrder = [
    ...unique,
    ...SECTION_ORDER_OPTIONS.map((section) => section.id).filter((id) => !unique.includes(id)),
  ]
  return completeOrder
}

function resolveTokens(tokens, preset) {
  const base = preset?.tokens || {}
  const next = { ...emptyTokens, ...base, ...(tokens || {}) }
  Object.keys(emptyTokens).forEach((key) => {
    const value = next[key]
    if (typeof value === 'string' && value.trim() === '') {
      next[key] = base[key] || emptyTokens[key]
    }
  })
  return next
}

function verifyMobileHeroDimensions(settings, submittedTokens) {
  for (const key of ['heroMobileMaxWidth', 'heroMobileHeight']) {
    if ((settings.tokens?.[key] || '') !== (submittedTokens[key] || '')) {
      throw new Error('Mobile hero dimensions were not saved. Update or restart the backend, then save again. Other theme changes may have been saved.')
    }
  }
}

function themeRadiusLabel(radius) {
  return RADIUS_OPTIONS.find((o) => o.value === radius)?.label || radius || 'Soft'
}

function isHttpUrl(value) {
  if (typeof value !== 'string') return false
  const trimmed = value.trim()
  if (!trimmed) return false
  if (!/^https?:\/\//i.test(trimmed)) return false
  try {
    const u = new URL(trimmed)
    return u.protocol === 'http:' || u.protocol === 'https:'
  } catch {
    return false
  }
}

function ThemeOverview({ tokens, layout, presetName }) {
  const radius = tokens.radius || '0.75rem'
  const btnRadius =
    layout.buttonStyle === 'sharp'
      ? '0.15rem'
      : layout.buttonStyle === 'square'
        ? '0.35rem'
        : layout.buttonStyle === 'rounded'
          ? `calc(${radius} + 0.35rem)`
          : layout.buttonStyle === 'soft'
            ? `calc(${radius} + 0.85rem)`
            : '999px'
  const cardShadow =
    layout.cardStyle === 'elevated'
      ? '0 16px 36px -22px rgba(0,0,0,0.7)'
      : layout.cardStyle === 'soft'
        ? '0 10px 28px -18px rgba(0,0,0,0.45)'
        : 'none'
  const cardBorder =
    layout.cardStyle === 'outline' || layout.cardStyle === 'glass'
      ? '1px solid rgba(255,255,255,0.18)'
      : '1px solid rgba(255,255,255,0.08)'
  const headingWeight =
    layout.headingWeight === 'regular'
      ? 400
      : layout.headingWeight === 'medium'
        ? 500
        : layout.headingWeight === 'semibold'
          ? 600
          : layout.headingWeight === 'black'
            ? 800
            : 700
  const scale =
    layout.fontScale === 'xs'
      ? 0.86
      : layout.fontScale === 'sm'
        ? 0.92
        : layout.fontScale === 'lg'
          ? 1.08
          : layout.fontScale === 'xl'
            ? 1.14
            : layout.fontScale === '2xl'
              ? 1.22
              : 1
  const heroLabel = HERO_STYLE_LABELS[layout.heroStyle] || layout.heroStyle
  const navLabel = NAV_STYLE_LABELS[layout.navStyle] || layout.navStyle
  const densityLabel = DENSITY_LABELS[layout.density] || layout.density
  const buttonLabel = BUTTON_STYLE_LABELS[layout.buttonStyle] || layout.buttonStyle
  const cardLabel = CARD_STYLE_LABELS[layout.cardStyle] || layout.cardStyle
  const weightLabel = HEADING_WEIGHT_LABELS[layout.headingWeight] || layout.headingWeight
  const scaleLabel = FONT_SCALE_LABELS[layout.fontScale] || layout.fontScale
  const colorChips = [
    { key: 'background', label: 'Canvas' },
    { key: 'backgroundGlow', label: 'Glow' },
    { key: 'primary', label: 'Brand' },
    { key: 'primaryGlow', label: 'Accent' },
    { key: 'surface', label: 'Panel' },
    { key: 'card', label: 'Card' },
    { key: 'foreground', label: 'Text' },
    { key: 'mutedForeground', label: 'Muted' },
  ]

  const boxStyle = {
    background: tokens.card || '#1a1a1a',
    borderRadius: radius,
    border: cardBorder,
    boxShadow: cardShadow,
  }

  return (
    <div
      className="overflow-hidden rounded-2xl border border-white/10"
      style={{
        background: layout.colorMode === 'gradient'
          ? `radial-gradient(ellipse 90% 80% at 15% 0%, color-mix(in oklab, ${tokens.backgroundGlow || tokens.primary || '#c44'} 40%, transparent), transparent 55%), ${tokens.background || '#0a0a0a'}`
          : tokens.background || '#0a0a0a',
        color: tokens.foreground || '#fff',
        fontFamily: `"${tokens.fontSans || 'Inter'}", system-ui, sans-serif`,
      }}
    >
      <div
        className="flex flex-wrap items-center justify-between gap-3 border-b px-4 py-3"
        style={{
          background: tokens.navbarBackground || tokens.surface || '#151515',
          color: tokens.navbarForeground || tokens.foreground || '#fff',
          borderColor: 'rgba(255,255,255,0.08)',
          minHeight: 58,
        }}
      >
        <div>
          <div
            style={{
              fontFamily: `"${tokens.fontDisplay || 'Space Grotesk'}", system-ui, sans-serif`,
              fontWeight: headingWeight,
              fontSize: `${1.05 * scale}rem`,
            }}
          >
            Theme overview
          </div>
          <p style={{ color: tokens.navbarMuted || tokens.mutedForeground || '#aaa', fontSize: 11, marginTop: 2 }}>
            {presetName ? `${presetName} · ` : ''}Live summary of colors, type, UI, and layout
          </p>
        </div>
        <span
          className="inline-flex items-center px-3 py-1.5 text-[11px] font-semibold"
          style={{
            background: layout.colorMode === 'gradient'
              ? `linear-gradient(135deg, ${tokens.primary || '#e11'}, ${tokens.primaryGlow || tokens.primary || '#f44'})`
              : tokens.primary || '#e11',
            color: tokens.primaryForeground || '#fff',
            borderRadius: btnRadius,
          }}
        >
          Brand action
        </span>
      </div>

      <div className="grid gap-3 p-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="p-3.5" style={boxStyle}>
          <div className="mb-2 text-[10px] font-semibold uppercase tracking-wide" style={{ color: tokens.mutedForeground || '#aaa' }}>
            Colors
          </div>
          <div className="mb-3 flex flex-wrap gap-1.5">
            {colorChips.map((chip) => (
              <span
                key={chip.key}
                title={chip.label}
                className="h-7 w-7 rounded-full border border-white/20 shadow-sm"
                style={{ background: tokens[chip.key] || '#333' }}
              />
            ))}
          </div>
          <p className="text-sm font-medium" style={{ fontFamily: `"${tokens.fontDisplay || 'Space Grotesk'}", system-ui, sans-serif`, fontWeight: headingWeight }}>
            Atmosphere + brand
          </p>
          <p className="mt-1 text-[11px] leading-relaxed" style={{ color: tokens.mutedForeground || '#aaa' }}>
            Page canvas, glow wash, brand/accent, panels, cards, and text tones currently applied to the storefront.
          </p>
        </div>

        <div className="p-3.5" style={boxStyle}>
          <div className="mb-2 text-[10px] font-semibold uppercase tracking-wide" style={{ color: tokens.mutedForeground || '#aaa' }}>
            Typography
          </div>
          <div
            className="mb-1"
            style={{
              fontFamily: `"${tokens.fontDisplay || 'Space Grotesk'}", system-ui, sans-serif`,
              fontWeight: headingWeight,
              fontSize: `${1.2 * scale}rem`,
              lineHeight: 1.15,
            }}
          >
            Display heading
          </div>
          <p className="mb-3 text-[12px] leading-relaxed" style={{ fontSize: `${0.85 * scale}rem` }}>
            Body copy uses {tokens.fontSans || 'Inter'} at {scaleLabel.toLowerCase()} scale for menus and descriptions.
          </p>
          <p className="text-[11px] leading-relaxed" style={{ color: tokens.mutedForeground || '#aaa' }}>
            Display: {tokens.fontDisplay || 'Space Grotesk'} · Weight: {weightLabel} · Scale: {scaleLabel}
          </p>
        </div>

        <div className="p-3.5" style={boxStyle}>
          <div className="mb-2 text-[10px] font-semibold uppercase tracking-wide" style={{ color: tokens.mutedForeground || '#aaa' }}>
            Components
          </div>
          <p className="mb-3 text-[11px] leading-relaxed" style={{ color: tokens.mutedForeground || '#aaa' }}>
            Buttons, cards, and corner roundness that shoppers see on product tiles and CTAs.
          </p>
          <div className="mb-3 flex flex-wrap gap-2">
            <span
              className="inline-flex h-8 items-center px-3 text-[11px] font-semibold"
              style={{
                background: layout.colorMode === 'gradient'
                  ? `linear-gradient(135deg, ${tokens.primary || '#e11'}, ${tokens.primaryGlow || tokens.primary || '#f44'})`
                  : tokens.primary || '#e11',
                color: tokens.primaryForeground || '#fff',
                borderRadius: btnRadius,
              }}
            >
              Primary CTA
            </span>
            <span
              className="inline-flex h-8 items-center px-3 text-[11px] font-medium"
              style={{
                border: `1px solid ${tokens.border || 'rgba(255,255,255,0.16)'}`,
                borderRadius: btnRadius,
                color: tokens.foreground || '#fff',
              }}
            >
              Ghost
            </span>
          </div>
          <p className="text-[11px] leading-relaxed" style={{ color: tokens.mutedForeground || '#aaa' }}>
            Button: {buttonLabel} · Card: {cardLabel} · Corners: {themeRadiusLabel(radius)}
          </p>
        </div>

        <div className="p-3.5" style={boxStyle}>
          <div className="mb-2 text-[10px] font-semibold uppercase tracking-wide" style={{ color: tokens.mutedForeground || '#aaa' }}>
            Page layout
          </div>
          <div
            className="mb-3 overflow-hidden"
            style={{
              height: layout.heroStyle === 'compact' ? 56 : layout.heroStyle === 'cinematic' ? 64 : 72,
              borderRadius:
                layout.heroStyle === 'fullBleed' || layout.heroStyle === 'cinematic'
                  ? 0
                  : layout.heroStyle === 'framed'
                    ? `calc(${radius} - 4px)`
                    : `calc(${radius} - 2px)`,
              border: layout.heroStyle === 'framed' ? '2px solid rgba(255,255,255,0.2)' : undefined,
              background: `linear-gradient(135deg, ${tokens.primary || '#e11'}, ${tokens.surface || '#222'})`,
            }}
          >
            <div className="flex h-full items-end p-2.5">
              <div>
                <div
                  className="text-[12px] font-semibold"
                  style={{
                    fontFamily: `"${tokens.fontDisplay || 'Space Grotesk'}", system-ui, sans-serif`,
                    fontWeight: headingWeight,
                  }}
                >
                  Hero band
                </div>
                <div className="text-[10px]" style={{ color: 'rgba(255,255,255,0.75)' }}>
                  {heroLabel}
                </div>
              </div>
            </div>
          </div>
          <p className="text-[11px] leading-relaxed" style={{ color: tokens.mutedForeground || '#aaa' }}>
            Nav: {navLabel} · Density: {densityLabel}. Controls how tall the header feels and how tight sections pack.
          </p>
        </div>
      </div>
    </div>
  )
}

const COLOR_FIELDS = [
  { key: 'background', label: 'Page background', hint: 'Main page canvas' },
  { key: 'backgroundGlow', label: 'Atmosphere glow', hint: 'Soft wash behind content' },
  { key: 'primary', label: 'Brand color', hint: 'Buttons & highlights' },
  { key: 'primaryGlow', label: 'Brand glow', hint: 'Accent shimmer' },
  { key: 'surface', label: 'Panels', hint: 'Nav / section surfaces' },
  { key: 'card', label: 'Cards', hint: 'Product & deal cards' },
  { key: 'foreground', label: 'Main text', hint: 'Headings & body' },
  { key: 'heading', label: 'Heading text', hint: 'Titles and display typography' },
  { key: 'mutedForeground', label: 'Secondary text', hint: 'Hints & captions' },
  { key: 'navbarBackground', label: 'Navbar background', hint: 'Header canvas and panels' },
  { key: 'navbarForeground', label: 'Navbar text', hint: 'Header labels and controls' },
  { key: 'navbarMuted', label: 'Navbar secondary text', hint: 'Tracking and subtle header text' },
  { key: 'navbarAccent', label: 'Navbar accent', hint: 'Links, icons, and active state' },
  { key: 'logoBackground', label: 'Logo background', hint: 'Container fill behind the logo' },
  { key: 'logoBorder', label: 'Logo border', hint: 'Frame around the logo' },
  { key: 'ring', label: 'Focus outline', hint: 'Selected / focused controls' },
]

function cssToHex(value, fallback = '#111111') {
  if (!value || typeof document === 'undefined') return fallback
  const trimmed = String(value).trim()
  if (/^#[0-9a-fA-F]{6}$/.test(trimmed)) return trimmed.toLowerCase()
  if (/^#[0-9a-fA-F]{3}$/.test(trimmed)) {
    const [r, g, b] = trimmed.slice(1)
    return `#${r}${r}${g}${g}${b}${b}`.toLowerCase()
  }
  try {
    const canvas = document.createElement('canvas')
    canvas.width = 1
    canvas.height = 1
    const ctx = canvas.getContext('2d', { willReadFrequently: true })
    if (!ctx) return fallback
    ctx.fillStyle = '#000000'
    ctx.fillStyle = trimmed
    const normalized = String(ctx.fillStyle || '')
    if (/^#[0-9a-fA-F]{6}$/i.test(normalized)) return normalized.toLowerCase()
    ctx.clearRect(0, 0, 1, 1)
    ctx.fillStyle = trimmed
    ctx.fillRect(0, 0, 1, 1)
    const [r, g, b, a] = ctx.getImageData(0, 0, 1, 1).data
    if (!a) return fallback
    const toHex = (n) => n.toString(16).padStart(2, '0')
    return `#${toHex(r)}${toHex(g)}${toHex(b)}`
  } catch {
    return fallback
  }
}

function ColorPickerField({ label, hint, value, disabled, onChange }) {
  const hex = useMemo(() => cssToHex(value || '#111111'), [value])
  const [text, setText] = useState(hex.toUpperCase())

  useEffect(() => {
    setText(hex.toUpperCase())
  }, [hex])

  return (
    <div
      className={cn(
        'flex min-w-0 flex-wrap items-center gap-2.5 rounded-lg border border-border/70 bg-muted/15 px-2.5 py-2 transition',
        disabled ? 'opacity-60' : 'hover:border-primary/40',
      )}
    >
      <span
        className={cn(
          'relative h-9 w-9 shrink-0 overflow-hidden rounded-md border border-black/10 shadow-sm ring-1 ring-white/10',
          disabled ? 'cursor-not-allowed' : 'cursor-pointer',
        )}
        style={{ background: value || hex }}
      >
        <input
          type="color"
          value={hex}
          disabled={disabled}
          onChange={(e) => onChange(e.target.value)}
          className="absolute inset-0 h-full w-full cursor-pointer opacity-0 disabled:cursor-not-allowed"
          aria-label={label}
        />
      </span>
      <div className="min-w-0 flex-1">
        <div className="truncate text-sm font-medium leading-tight">{label}</div>
        {hint ? <div className="truncate text-[10px] text-muted-foreground">{hint}</div> : null}
      </div>
      <Input
        value={text}
        disabled={disabled}
        onChange={(e) => {
          let next = e.target.value.trim().toUpperCase()
          if (!next.startsWith('#')) next = `#${next}`
          if (!/^#[0-9A-F]{0,6}$/.test(next)) return
          setText(next)
          if (next.length === 7) onChange(next.toLowerCase())
        }}
        onBlur={() => {
          if (/^#[0-9A-F]{6}$/.test(text)) onChange(text.toLowerCase())
          else setText(hex.toUpperCase())
        }}
        className="h-8 w-[5.75rem] shrink-0 px-2 font-mono text-[11px] uppercase"
        maxLength={7}
        placeholder="#000000"
      />
    </div>
  )
}

function LogoField({ value, disabled, onChange, token, onUploadChange }) {
  const [text, setText] = useState(value || '')
  const [touched, setTouched] = useState(false)
  const [uploading, setUploading] = useState(false)
  const fileInputRef = useRef(null)

  useEffect(() => {
    setText(value || '')
  }, [value])

  const trimmed = text.trim()
  const showError = touched && trimmed.length > 0 && !isHttpUrl(trimmed)

  const commit = () => {
    if (!trimmed) {
      onChange('')
      return
    }
    if (isHttpUrl(trimmed)) onChange(trimmed)
  }

  const handleUpload = async (event) => {
    const file = event.target.files?.[0]
    if (!file) return
    if (!file.type.startsWith('image/')) {
      toast.error('Choose an image file')
      event.target.value = ''
      return
    }

    setUploading(true)
    onUploadChange(1)
    try {
      const uploadedUrl = await uploadCatalogImage(token, file, { requirePublic: true })
      const imageUrl = resolveMediaUrl(uploadedUrl)
      if (!imageUrl) throw new Error('The uploaded image did not return a usable URL')
      setText(imageUrl)
      setTouched(false)
      onChange(imageUrl)
      toast.success('Brand logo uploaded')
    } catch (err) {
      toast.error(err.message || 'Brand logo upload failed')
    } finally {
      setUploading(false)
      onUploadChange(-1)
      event.target.value = ''
    }
  }

  return (
    <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-2">
      <Label>Brand logo</Label>
      <div className="flex flex-wrap items-center gap-3">
        <Button
          type="button"
          variant="outline"
          disabled={disabled || uploading || !token}
          onClick={() => fileInputRef.current?.click()}
        >
          {uploading ? (
            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
          ) : (
            <Upload className="mr-2 h-4 w-4" />
          )}
          {uploading ? 'Uploading…' : 'Upload logo'}
        </Button>
        <Input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          className="hidden"
          disabled={disabled || uploading || !token}
          onChange={handleUpload}
        />
        <span className="text-[11px] text-muted-foreground">
          Or paste a public image URL below.
        </span>
      </div>
      <Input
        value={text}
        disabled={disabled}
        placeholder="https://cdn.example.com/logo.png"
        onChange={(e) => setText(e.target.value)}
        onBlur={() => {
          setTouched(true)
          commit()
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            setTouched(true)
            commit()
          }
        }}
      />
      <p className="text-[11px] text-muted-foreground">
        Leave empty to use the default bundled logo. Recommended: transparent PNG, JPG, WEBP, or SVG at least 200px wide.
      </p>
      {showError ? (
        <p className="text-[11px] font-medium text-destructive">
          Please enter a valid http(s) URL, or leave blank.
        </p>
      ) : null}
      {value ? (
        <div className="flex items-center gap-2.5 rounded-lg border border-border/70 bg-muted/15 p-2">
          <div className="grid h-12 w-20 shrink-0 place-items-center overflow-hidden rounded-md border border-border bg-background/60">
            <img
              src={value}
              alt="Logo preview"
              className="max-h-full max-w-full object-contain"
            />
          </div>
          <div className="min-w-0 flex-1">
            <div className="truncate text-xs font-medium">Logo preview</div>
            <div className="truncate text-[10px] text-muted-foreground">{value}</div>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={disabled}
            onClick={() => {
              setText('')
              setTouched(false)
              onChange('')
            }}
          >
            Clear
          </Button>
        </div>
      ) : (
        <div className="flex items-center gap-2 rounded-lg border border-dashed border-border/70 bg-muted/10 px-3 py-2.5 text-[11px] text-muted-foreground">
          Using default bundled logo.
        </div>
      )}
    </div>
  )
}

function PageBackgroundField({ value, opacity, disabled, onChange, onOpacityChange, token, onUploadChange }) {
  const [text, setText] = useState(value || '')
  const [uploading, setUploading] = useState(false)
  const fileInputRef = useRef(null)

  useEffect(() => {
    setText(value || '')
  }, [value])

  const handleUpload = async (event) => {
    const file = event.target.files?.[0]
    if (!file) return
    if (!file.type.startsWith('image/')) {
      toast.error('Choose an image file')
      event.target.value = ''
      return
    }

    setUploading(true)
    onUploadChange(1)
    try {
      const uploadedUrl = await uploadCatalogImage(token, file, { requirePublic: true })
      const imageUrl = resolveMediaUrl(uploadedUrl)
      if (!imageUrl) throw new Error('The uploaded image did not return a usable URL')
      setText(imageUrl)
      onChange(imageUrl)
      toast.success('Page background uploaded')
    } catch (err) {
      toast.error(err.message || 'Page background upload failed')
    } finally {
      setUploading(false)
      onUploadChange(-1)
      event.target.value = ''
    }
  }

  const commitText = (next) => {
    setText(next)
    if (!next.trim() || isHttpUrl(next.trim())) onChange(next.trim())
  }

  const remove = () => {
    setText('')
    onChange('')
  }

  return (
    <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-3 rounded-lg border border-border/70 bg-muted/20 p-3">
      <div>
        <Label>Page background image</Label>
        <p className="mt-1 text-[11px] text-muted-foreground">
          Fixed cover image for the complete storefront background.
        </p>
      </div>
      {value ? (
        <div className="relative h-28 overflow-hidden rounded-lg border border-border/70 bg-muted">
          <img src={value} alt="Page background preview" className="h-full w-full object-cover" />
          <Button
            type="button"
            variant="secondary"
            size="sm"
            className="absolute right-2 top-2"
            disabled={disabled}
            onClick={remove}
          >
            Remove
          </Button>
        </div>
      ) : null}
      <div className="flex flex-wrap items-center gap-2">
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={disabled || uploading || !token}
          onClick={() => fileInputRef.current?.click()}
        >
          {uploading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Upload className="mr-2 h-4 w-4" />}
          {uploading ? 'Uploading…' : 'Upload background'}
        </Button>
        <Input
          ref={fileInputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp,image/avif"
          className="hidden"
          disabled={disabled || uploading || !token}
          onChange={handleUpload}
        />
      </div>
      <Input
        value={text}
        disabled={disabled}
        placeholder="https://cdn.example.com/background.jpg"
        onChange={(event) => commitText(event.target.value)}
        onBlur={() => {
          if (text.trim() && !isHttpUrl(text.trim())) toast.error('Enter a valid public http(s) image URL')
        }}
      />
      <div className="grid gap-2">
        <div className="flex items-center justify-between">
          <Label>Image opacity</Label>
          <span className="text-xs tabular-nums text-muted-foreground">{opacity}%</span>
        </div>
        <Input
          type="range"
          min="0"
          max="100"
          step="1"
          value={opacity}
          disabled={disabled}
          onChange={(event) => onOpacityChange(event.target.value)}
        />
      </div>
    </div>
  )
}

function CategoryBannerField({ token, canSave, drafts, savedCategories, onStage, onUploadChange }) {
  const branchId = useAppSelector(selectSelectedBranchId)
  const { can, canManage } = usePermission()
  const canView = can('products.view') || can('pos.view')
  const canEditProducts = canManage('products')
  const canEdit = canEditProducts && canSave
  const [categories, setCategories] = useState([])
  const [selectedId, setSelectedId] = useState('')
  const [loading, setLoading] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const inputRef = useRef(null)
  const iconInputRef = useRef(null)

  useEffect(() => {
    if (!token || !canView) return undefined
    let active = true
    setCategories([])
    setSelectedId('')
    setError('')
    setLoading(true)
    fetchCatalogCategories(token, apiBranchParams(branchId))
      .then((items) => {
        if (active) setCategories(items)
      })
      .catch((err) => {
        if (active) setError(err.message || 'Failed to load categories')
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => { active = false }
  }, [token, branchId, canView])

  const category = savedCategories[selectedId] || categories.find((item) => item.id === selectedId)
  const imageValue = drafts[selectedId]?.image ?? category?.image
  const iconValue = drafts[selectedId]?.bannerIcon ?? category?.bannerIcon ?? ''
  const iconImageValue = drafts[selectedId]?.bannerIconImage ?? category?.bannerIconImage ?? ''
  const bannerLayout = getBannerLayout(drafts[selectedId]?.bannerLayout ?? category?.bannerLayout)
  const image = resolveMediaUrl(imageValue)
  const iconImage = resolveMediaUrl(iconImageValue)
  const SelectedIcon = CATEGORY_BANNER_ICONS.find((item) => item.value === iconValue)?.Icon
  const supportedImage = (file) =>
    /^image\/(jpeg|png|webp|gif)$/i.test(file.type) && /\.(jpe?g|png|webp|gif)$/i.test(file.name)

  const handleUpload = async (event) => {
    const input = event.target
    const file = input.files?.[0]
    if (!file || !category || !token || !canEdit) return
    if (!file.type.startsWith('image/')) {
      toast.error('Choose an image file')
      input.value = ''
      return
    }
    setBusy(true)
    onUploadChange(1)
    try {
      const url = await uploadCatalogImage(token, file)
      onStage(category, { image: url })
      toast.message('Category banner ready — press Save changes to publish')
    } catch (err) {
      toast.error(err.message || 'Failed to upload category banner')
    } finally {
      setBusy(false)
      onUploadChange(-1)
      input.value = ''
    }
  }

  const handleRemove = () => {
    if (!category || !token || !canEdit) return
    onStage(category, { image: '' })
  }

  const handleIconUpload = async (event) => {
    const input = event.target
    const file = input.files?.[0]
    if (!file || !category || !token || !canEdit) return
    if (!supportedImage(file)) {
      toast.error('Choose a JPG, PNG, WebP or GIF image')
      input.value = ''
      return
    }
    setBusy(true)
    onUploadChange(1)
    try {
      const url = await uploadCatalogImage(token, file)
      onStage(category, { bannerIconImage: url })
      toast.message('Category icon ready — press Save changes to publish')
    } catch (err) {
      toast.error(err.message || 'Failed to upload category icon')
    } finally {
      setBusy(false)
      onUploadChange(-1)
      input.value = ''
    }
  }

  return (
    <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-3 rounded-lg border border-border/70 bg-muted/20 p-3">
      <div>
        <Label>Category banner image</Label>
        <p className="mt-1 text-[11px] text-muted-foreground">
          Choose a category to upload its heading background. The image appears on the storefront preview after saving.
        </p>
      </div>
      {!canView ? (
        <p className="text-xs text-muted-foreground">Products view permission is required to see categories.</p>
      ) : error ? (
        <p className="text-xs text-destructive" role="alert">{error}</p>
      ) : loading ? (
        <p className="text-xs text-muted-foreground">Loading categories...</p>
      ) : categories.length === 0 ? (
        <p className="text-xs text-muted-foreground">No categories found for the selected branch.</p>
      ) : (
        <>
          <Select value={selectedId} onValueChange={setSelectedId} disabled={busy}>
            <SelectTrigger aria-label="Select category" className="w-full min-w-0 [&_[data-slot=select-value]]:min-w-0"><SelectValue placeholder="Select a category" /></SelectTrigger>
            <SelectContent>
              {categories.map((item) => (
                <SelectItem key={item.id} value={item.id}>
                  {item.name}{item.isVisible === false ? ' (hidden)' : ''}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {category ? (
            <>
              {image ? (
                <img src={image} alt={`${category.name} banner preview`} className="h-28 w-full rounded-lg border border-border object-cover" />
              ) : (
                <p className="text-xs text-muted-foreground">No image selected. The theme gradient will be used.</p>
              )}
              <div className="flex flex-wrap gap-2">
                <Button type="button" variant="outline" size="sm" disabled={!canEdit || busy} onClick={() => inputRef.current?.click()}>
                  {busy ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Upload className="mr-2 h-4 w-4" />}
                  Upload image
                </Button>
                <Input ref={inputRef} type="file" accept="image/*" className="hidden" disabled={!canEdit || busy} onChange={handleUpload} />
                {imageValue ? (
                  <Button type="button" variant="outline" size="sm" disabled={!canEdit || busy} onClick={handleRemove}>
                    Remove
                  </Button>
                ) : null}
              </div>
              <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-3 border-t pt-3">
                <Label>Banner content</Label>
                {[
                  ['showLabel', 'Category selection label'],
                  ['showName', 'Category name'],
                  ['showDescription', 'Description'],
                  ['showCount', 'Item count'],
                  ['showIcon', 'Decorative icon'],
                ].map(([key, label]) => (
                  <div key={key} className="flex items-center justify-between gap-3">
                    <Label htmlFor={`banner-${key}`}>{label}</Label>
                    <Switch
                      id={`banner-${key}`}
                      checked={bannerLayout[key]}
                      disabled={!canEdit || busy}
                      onCheckedChange={(checked) => onStage(category, { bannerLayout: { ...bannerLayout, [key]: checked } })}
                    />
                  </div>
                ))}
                <div className="grid grid-cols-2 gap-3">
                  {[['mobileHeight', 'Mobile height'], ['desktopHeight', 'Desktop height']].map(([key, label]) => (
                    <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-1" key={key}>
                      <Label htmlFor={`banner-${key}`}>{label} (px)</Label>
                      <Input
                        id={`banner-${key}`}
                        type="number" min="80" max="800" step="1"
                        placeholder="Auto"
                        value={bannerLayout[key]}
                        disabled={!canEdit || busy}
                        onChange={(event) => onStage(category, { bannerLayout: { ...bannerLayout, [key]: event.target.value } })}
                      />
                    </div>
                  ))}
                </div>
                <p className="text-xs text-muted-foreground">Leave height blank for automatic sizing. Set 80–800 px; content scrolls if it does not fit.</p>
              </div>
              <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-2 border-t pt-3">
                <Label>Category banner icon</Label>
                <p className="text-xs text-muted-foreground">Select an icon or upload a JPG, PNG, WebP or GIF. An uploaded image replaces the selected icon.</p>
                <Select
                  value={iconValue || 'auto'}
                  disabled={!canEdit || busy}
                  onValueChange={(value) => onStage(category, { bannerIcon: value === 'auto' ? '' : value, bannerIconImage: '' })}
                >
                  <SelectTrigger aria-label="Select category banner icon" className="w-full min-w-0 [&_[data-slot=select-value]]:min-w-0"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="auto">Automatic (category default)</SelectItem>
                    {CATEGORY_BANNER_ICONS.map(({ value, label }) => <SelectItem key={value} value={value}>{label}</SelectItem>)}
                  </SelectContent>
                </Select>
                <div className="flex flex-wrap items-center gap-2">
                  {iconImage ? <img src={iconImage} alt="Category icon preview" className="h-12 w-12 rounded border object-contain p-1" /> : SelectedIcon ? <SelectedIcon aria-label="Selected icon preview" className="h-10 w-10 text-primary" /> : null}
                  <Button type="button" variant="outline" size="sm" disabled={!canEdit || busy} onClick={() => iconInputRef.current?.click()}>
                    {busy ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Upload className="mr-2 h-4 w-4" />}
                    Upload icon
                  </Button>
                  <Input ref={iconInputRef} type="file" accept=".jpg,.jpeg,.png,.webp,.gif" className="hidden" disabled={!canEdit || busy} onChange={handleIconUpload} />
                  {iconImageValue ? (
                    <Button type="button" variant="outline" size="sm" disabled={!canEdit || busy} onClick={() => onStage(category, { bannerIconImage: '' })}>
                      Remove icon image
                    </Button>
                  ) : null}
                </div>
              </div>
              {!canEditProducts || !canManage('settings') ? <p className="text-xs text-muted-foreground">Products and settings manage permissions are required to change this category banner.</p> : null}
            </>
          ) : null}
        </>
      )}
    </div>
  )
}

function LogoDimensionField({ label, value, disabled, onChange }) {
  const size = splitLogoSize(value)
  const unitLimit = size.unit === '%' ? 100 : size.unit === 'vh' ? 100 : 9999
  const updateValue = (next) => {
    const parsed = Number(next)
    const safeValue = Number.isFinite(parsed) ? Math.min(unitLimit, Math.max(0, parsed)) : 0
    onChange(`${safeValue}${size.unit}`)
  }
  const updateUnit = (unit) => onChange(`${Math.min(size.value, unit === '%' || unit === 'vh' ? 100 : 9999)}${unit}`)

  return (
    <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-2">
      <Label>{label}</Label>
      <div className="grid grid-cols-[minmax(0,1fr)_88px] gap-2">
        <Input
          type="number"
          min="0"
          max={unitLimit}
          step="0.1"
          disabled={disabled}
          value={size.value}
          onChange={(event) => updateValue(event.target.value)}
          aria-label={`${label} value`}
        />
        <Select value={size.unit} disabled={disabled} onValueChange={updateUnit}>
          <SelectTrigger><SelectValue /></SelectTrigger>
          <SelectContent>
            {LOGO_UNITS.map((unit) => (
              <SelectItem key={unit} value={unit}>{unit}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
    </div>
  )
}

const PREVIEW_DESKTOP_WIDTH = 1280
const PREVIEW_MOBILE_WIDTH = 390

const isLocalHost = (host) => /^(localhost|127\.0\.0\.1|\[::1\])$/.test(host)
// Built with a localhost preview URL but served from a real domain
const PREVIEW_URL_IS_LOCALHOST_ON_SERVER = (() => {
  try {
    return isLocalHost(new URL(WEBSITE_URL).hostname) && !isLocalHost(window.location.hostname)
  } catch {
    return false
  }
})()

function LiveSitePreview({ iframeRef, iframeKey, src, loaded, ready, timedOut, onLoad, onReload, device }) {
  const boxRef = useRef(null)
  const [box, setBox] = useState({ w: 0, h: 0 })

  useEffect(() => {
    const el = boxRef.current
    if (!el || typeof ResizeObserver === 'undefined') return undefined
    const ro = new ResizeObserver((entries) => {
      const rect = entries[0]?.contentRect
      if (!rect) return
      setBox({ w: rect.width, h: rect.height })
    })
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  const previewWidth = device === 'mobile' ? PREVIEW_MOBILE_WIDTH : PREVIEW_DESKTOP_WIDTH
  const scale = box.w > 0 ? box.w / previewWidth : 1
  const safeScale = device === 'mobile' ? Math.min(1, scale) : Math.min(1, Math.max(scale, 0.35))
  const iframeHeight = box.h > 0 ? Math.max(box.h / safeScale, 900) : 900

  return (
    <div ref={boxRef} className="relative h-full min-h-[420px] w-full overflow-hidden bg-muted/40">
      {!loaded || !ready ? (
        <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-3 bg-background/90 p-6 text-center" role="status">
          {timedOut ? (
            <>
              <p className="max-w-xs text-sm text-muted-foreground">
                {PREVIEW_URL_IS_LOCALHOST_ON_SERVER
                  ? `The preview URL is ${WEBSITE_URL}, which points to your own computer. Set VITE_WEBSITE_URL to the live website address and rebuild the admin frontend.`
                  : `The website preview at ${WEBSITE_URL} is not responding. Check that the website is running, uses https like this admin, and does not block embedding (X-Frame-Options / frame-ancestors).`}
              </p>
              <Button type="button" variant="outline" size="sm" onClick={onReload}>Retry preview</Button>
            </>
          ) : (
            <>
              <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
              <span className="text-sm text-muted-foreground">Connecting to website preview...</span>
            </>
          )}
        </div>
      ) : null}
      <iframe
        key={iframeKey}
        ref={iframeRef}
        title="Restaurant website theme preview"
        src={src}
        onLoad={onLoad}
        className="absolute left-0 top-0 origin-top-left border-0 bg-background"
        style={{
          left: Math.max(0, (box.w - previewWidth * safeScale) / 2),
          width: previewWidth,
          height: iframeHeight,
          transform: `scale(${safeScale})`,
          transformOrigin: 'top left',
        }}
      />
    </div>
  )
}

export default function ThemePage() {
  const dispatch = useAppDispatch()
  const { token } = useAppSelector(selectAuth)
  const selectedBranchId = useAppSelector(selectSelectedBranchId)
  const { canManage } = usePermission()
  const canEdit = canManage('settings')
  const iframeRef = useRef(null)
  const reloadTimer = useRef(null)

  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [loadAttempt, setLoadAttempt] = useState(0)
  const [saving, setSaving] = useState(false)
  const [applyingPreset, setApplyingPreset] = useState(false)
  const [activeUploads, setActiveUploads] = useState(0)
  const [pendingAction, setPendingAction] = useState(null)
  const [categoryDrafts, setCategoryDrafts] = useState({})
  const [savedCategories, setSavedCategories] = useState({})
  const [iframeKey, setIframeKey] = useState(0)
  const [iframeReady, setIframeReady] = useState(false)
  const [iframeLoaded, setIframeLoaded] = useState(false)
  const [previewTimedOut, setPreviewTimedOut] = useState(false)
  const [previewDevice, setPreviewDevice] = useState('desktop')
  const [presetId, setPresetId] = useState('midnight_ember')
  const [tokens, setTokens] = useState(() => resolveTokens(DEFAULT_PRESETS[0].tokens, DEFAULT_PRESETS[0]))
  const [layout, setLayout] = useState(() => mergeLayout(DEFAULT_PRESETS[0].layout))

  const [presets, setPresets] = useState(DEFAULT_PRESETS)
  const [fontAllowlist, setFontAllowlist] = useState([])
  const [options, setOptions] = useState(DEFAULT_OPTIONS)
  const [fineTuneTab, setFineTuneTab] = useState('colors')
  const [savedSignature, setSavedSignature] = useState('')

  const activePreset = useMemo(
    () => presets.find((p) => p.id === presetId) || presets[0] || DEFAULT_PRESETS[0],
    [presets, presetId],
  )

  const draftTheme = useMemo(
    () => ({ presetId, tokens: resolveTokens(tokens, activePreset), layout: mergeLayout(layout) }),
    [presetId, tokens, layout, activePreset],
  )

  const draftSignature = useMemo(() => stableStringify(draftTheme), [draftTheme])
  const themeDirty = !loading && savedSignature !== '' && draftSignature !== savedSignature
  const isDirty = themeDirty || Object.keys(categoryDrafts).length > 0
  const orderedSections = useMemo(() => normalizeSectionOrder(layout.sectionOrder), [layout.sectionOrder])

  const applyPayload = (settings, before) => {
    const nextPresets = withModernThemes(
      settings.presets?.length ? settings.presets : DEFAULT_PRESETS,
    )
    const nextPresetId = resolveActivePresetId(settings, nextPresets)
    const nextPreset = nextPresets.find((p) => p.id === nextPresetId) || nextPresets[0]
    const resolvedTokens = resolveTokens(settings.tokens, nextPreset)
    const mergedLayout = mergeLayout(settings.layout)

    setPresets(nextPresets)
    setPresetId(nextPresetId)
    setTokens((current) => before ? preserveChanges(resolvedTokens, before.tokens, current) : resolvedTokens)
    setLayout((current) => before ? preserveChanges(mergedLayout, before.layout, current) : mergedLayout)
    setFontAllowlist(settings.fontAllowlist || [])
    setOptions(Object.fromEntries(
      Object.entries(DEFAULT_OPTIONS).map(([key, fallback]) => [
        key, Array.isArray(settings.options?.[key])
        ? key === 'navStyles'
          ? fallback
          : key === 'cardLayouts'
            ? settings.options[key].filter((value) => value !== 'glass' && value !== 'overlay')
            : settings.options[key]
          : fallback,
      ]),
    ))
    setSavedSignature(stableStringify({ presetId: nextPresetId, tokens: resolvedTokens, layout: mergedLayout }))
  }

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    setLoadError('')
    ;(async () => {
      try {
        const settings = await fetchThemeSettings(token)
        if (!cancelled) applyPayload(settings)
      } catch (err) {
        if (!cancelled) setLoadError(err.message || 'Failed to load theme')
      } finally {
        if (!cancelled) setLoading(false)
      }
    })()
    return () => { cancelled = true }
  }, [token, loadAttempt])

  useEffect(() => {
    const expectedOrigin = new URL(WEBSITE_URL).origin
    const handlePreviewMessage = (event) => {
      if (event.source !== iframeRef.current?.contentWindow || event.origin !== expectedOrigin) return
      if (event.data?.type === PREVIEW_READY_MESSAGE) {
        setPreviewTimedOut(false)
        setIframeReady(true)
      }
    }
    window.addEventListener('message', handlePreviewMessage)
    return () => window.removeEventListener('message', handlePreviewMessage)
  }, [iframeKey])

  useEffect(() => {
    if (loading || loadError || (iframeLoaded && iframeReady)) return undefined
    const timeout = window.setTimeout(() => setPreviewTimedOut(true), 12000)
    return () => window.clearTimeout(timeout)
  }, [iframeKey, iframeLoaded, iframeReady, loading, loadError])

  useEffect(() => {
    if (!iframeLoaded || !iframeReady || loading) return
    const frame = iframeRef.current
    if (!frame?.contentWindow) return
    const timeout = window.setTimeout(() => {
      try {
        frame.contentWindow.postMessage({
          type: PREVIEW_MESSAGE,
          theme: draftTheme,
          previewBranchId: apiBranchParams(selectedBranchId).branchId || null,
        }, WEBSITE_URL)
      } catch (error) {
        console.error('Unable to update website theme preview', error)
      }
    }, 120)
    return () => window.clearTimeout(timeout)
  }, [draftTheme, iframeLoaded, iframeReady, loading, iframeKey, selectedBranchId])

  useEffect(() => () => window.clearTimeout(reloadTimer.current), [])

  const selectedPreset = useMemo(
    () => presets.find((p) => p.id === presetId) || null,
    [presets, presetId],
  )

  const displayFonts = fontAllowlist.filter((f) => f.role === 'display' || f.role === 'both')
  const sansFonts = fontAllowlist.filter((f) => f.role === 'sans' || f.role === 'both')

  const selectPreset = (id) => {
    const preset = presets.find((p) => p.id === id)
    if (!preset || !canEdit || !token || saving || applyingPreset || activeUploads) return
    setPresetId(id) 
    setTokens({
      ...resolveTokens(preset.tokens, preset),
      logoUrl: tokens.logoUrl || '',
      pageBackgroundUrl: tokens.pageBackgroundUrl || '',
      pageBackgroundOpacity: tokens.pageBackgroundOpacity || '25',
    })
    setLayout(mergeLayout(preset.layout))
    toast.message(`${preset.name} selected — press Save changes to publish`)
  }

  // Layout presets change page structure only; colors, fonts, radius and logo are kept
  const selectLayoutPreset = async (preset) => {
    if (!canEdit || !token || saving || applyingPreset || activeUploads) return
    const before = { tokens, layout }
    setApplyingPreset(true)
    try {
      const submittedTokens = resolveTokens(tokens, activePreset)
      const settings = await updateThemeSettings(token, {
        presetId: toServerPresetId(presetId),
        tokens: submittedTokens,
        layout: { ...mergeLayout(layout), ...preset.layout },
      })
      verifyMobileHeroDimensions(settings, submittedTokens)
      applyPayload(settings, before)
      toast.success(`${preset.name} layout applied to the website`)
    } catch (err) {
      toast.error(err.message || 'Failed to apply layout')
    } finally {
      setApplyingPreset(false)
    }
  }

  const resetToPreset = () => {
    if (!selectedPreset) return
    setTokens({ ...resolveTokens(selectedPreset.tokens, selectedPreset), ...pickKeys(tokens, BRAND_TOKEN_KEYS) })
    setLayout({ ...mergeLayout(selectedPreset.layout), ...pickKeys(layout, BRAND_LAYOUT_KEYS) })
    toast.message(`Reset to ${selectedPreset.name} — press Save to apply (logo is kept)`)
  }

  const reloadPreview = () => {
    window.clearTimeout(reloadTimer.current)
    reloadTimer.current = window.setTimeout(() => {
      setIframeLoaded(false)
      setIframeReady(false)
      setPreviewTimedOut(false)
      setIframeKey((k) => k + 1)
    }, RELOAD_DEBOUNCE_MS)
  }

  const handlePreviewLoad = () => {
    setIframeLoaded(true)
    setIframeReady(false)
    iframeRef.current?.contentWindow?.postMessage(
      { type: PREVIEW_REQUEST_MESSAGE },
      new URL(WEBSITE_URL).origin,
    )
  }

  const requestPreset = (type, preset) => {
    if (themeDirty) setPendingAction({ type, preset })
    else if (type === 'theme') selectPreset(preset)
    else selectLayoutPreset(preset)
  }

  const moveSection = (sectionId, offset) => {
    setLayout((prev) => {
      const order = normalizeSectionOrder(prev.sectionOrder)
      const index = order.indexOf(sectionId)
      const target = index + offset
      if (index < 0 || target < 0 || target >= order.length) return prev
      const displaced = order[index]
      order[index] = order[target]
      order[target] = displaced
      return { ...prev, sectionOrder: order }
    })
  }

  const handleStageCategoryBanner = (category, changes) => {
    setCategoryDrafts((current) => stageCategoryBanner(current, category, changes))
  }

  const handleSave = async () => {
    if (!canEdit || !token || saving || applyingPreset || activeUploads || !isDirty) return
    for (const draft of Object.values(categoryDrafts)) {
      for (const key of ['mobileHeight', 'desktopHeight']) {
        const height = draft.bannerLayout?.[key]
        if (height !== undefined && height !== '' && (!Number.isInteger(Number(height)) || Number(height) < 80 || Number(height) > 800)) {
          toast.error('Banner heights must be whole numbers between 80 and 800 pixels.')
          return
        }
      }
    }
    const before = { tokens, layout }
    let savedAny = false
    setSaving(true)
    try {
      if (themeDirty) {
        const submittedTokens = resolveTokens(tokens, activePreset)
        const settings = await updateThemeSettings(token, {
          presetId: toServerPresetId(presetId),
          tokens: submittedTokens,
          layout: mergeLayout(layout),
        })
        verifyMobileHeroDimensions(settings, submittedTokens)
        applyPayload(settings, before)
        savedAny = true
      }
      for (const [id, draft] of Object.entries(categoryDrafts)) {
        const updated = await updateCategoryRequest(token, id, draft)
        dispatch(updateCategory(updated))
        setSavedCategories((current) => ({ ...current, [updated.id]: updated }))
        setCategoryDrafts((current) => {
          const next = { ...current }
          delete next[updated.id]
          return next
        })
        savedAny = true
      }
      toast.success('Website changes saved')
    } catch (err) {
      const message = err.message || 'Failed to save website changes'
      toast.error(savedAny ? `Some changes were saved. ${message} Remaining changes are unsaved.` : message)
    } finally {
      if (savedAny) reloadPreview()
      setSaving(false)
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center py-24">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    )
  }

  if (loadError) {
    return (
      <div className="space-y-5">
        <PageHeader title="Website Theme" description="Manage the storefront theme and preview." />
        <Card>
          <CardContent className="flex flex-col items-start gap-3 py-6">
            <p className="text-sm text-destructive" role="alert">{loadError}</p>
            <Button type="button" variant="outline" onClick={() => setLoadAttempt((value) => value + 1)}>
              <RefreshCw className="mr-2 h-4 w-4" /> Retry
            </Button>
          </CardContent>
        </Card>
      </div>
    )
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="Website Theme"
        description="Pick a pack, tune your theme, and arrange storefront sections with a live preview."
      />
      {selectedPreset ? (
        <div className="-mt-3 flex items-center gap-2 text-xs text-muted-foreground">
          <Badge variant={isDirty ? 'outline' : 'default'} className={isDirty ? 'border-amber-500/40 text-amber-600' : ''}>
            {isDirty ? 'Unsaved changes' : 'Saved'}
          </Badge>
          <span>{themeDirty ? 'Selected' : 'Active'}: <strong className="font-medium text-foreground">{selectedPreset.name}</strong></span>
        </div>
      ) : null}

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">Theme gallery</CardTitle>
          <CardDescription>
            Choose a complete theme pack. Selecting a pack applies its colors, typography, and base layout. Your logo and page background are kept.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-5">
            {presets.map((preset) => {
              const active = preset.id === presetId
              return (
                <button
                  key={preset.id}
                  type="button"
                  disabled={!canEdit || saving || applyingPreset || activeUploads > 0}
                  aria-pressed={active}
                  onClick={() => requestPreset('theme', preset.id)}
                  className={cn(
                    'relative overflow-hidden text-left rounded-xl border p-3 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                    active ? 'border-primary shadow-sm' : 'border-border hover:border-primary/40',
                    !canEdit && 'opacity-70 cursor-not-allowed',
                  )}
                  style={{
                    background: `radial-gradient(ellipse 120% 80% at 50% 0%, color-mix(in oklab, ${
                      preset.swatches?.backgroundGlow || preset.swatches?.primary || 'transparent'
                    } 33%, transparent), ${preset.swatches?.background || '#111'} 70%)`,
                    color: preset.tokens?.foreground || '#fff',
                  }}
                >
                  {active ? (
                    <span className="absolute right-2 top-2 grid h-5 w-5 place-items-center rounded-full bg-primary text-primary-foreground">
                      <Check className="h-3 w-3" />
                    </span>
                  ) : null}
                  <div className="mb-2 flex gap-1">
                    {[preset.swatches?.background, preset.swatches?.backgroundGlow, preset.swatches?.primary, preset.swatches?.surface]
                      .filter(Boolean)
                      .map((c, i) => (
                        <span key={`${preset.id}-sw-${i}`} className="h-5 w-5 rounded-full border border-white/20 shadow-sm" style={{ background: c }} />
                      ))}
                  </div>
                  <div className="pr-6 text-sm font-semibold">{preset.name}</div>
                  <p className="mt-0.5 line-clamp-2 text-[11px] leading-snug opacity-80">{preset.vibe}</p>
                </button>
              )
            })}
          </div>
        </CardContent>
      </Card>

      <LayoutGallery
        layout={layout}
        disabled={!canEdit || saving || applyingPreset || activeUploads > 0}
        onSelect={(preset) => requestPreset('layout', preset)}
      />

      <Card className="overflow-hidden border-border/60 p-0">
        <CardHeader className="pb-2">
          <CardTitle className="text-base">Theme overview</CardTitle>
          <CardDescription>
            Connected summary of the active pack — four detail boxes update as you fine-tune.
          </CardDescription>
        </CardHeader>
        <CardContent className="pt-0">
          <ThemeOverview tokens={tokens} layout={layout} presetName={selectedPreset?.name} />
        </CardContent>
      </Card>

      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-5 lg:grid-cols-[minmax(320px,400px)_minmax(0,1fr)]">
        <Card className="min-w-0 lg:sticky lg:top-16 lg:h-[calc(100vh-5.5rem)] lg:max-h-[calc(100vh-5.5rem)] lg:overflow-hidden lg:flex lg:flex-col">
          <CardHeader className="flex shrink-0 flex-row items-start justify-between gap-3 space-y-0 px-4 pb-3 sm:px-6">
            <div className="min-w-0">
              <CardTitle className="text-base">Fine-tune</CardTitle>
              <CardDescription>Tabs for each area. Overview + live site update together.</CardDescription>
            </div>
            <Button type="button" variant="outline" size="sm" className="shrink-0" onClick={resetToPreset} disabled={!canEdit || saving || applyingPreset || activeUploads > 0}>
              <RotateCcw className="h-3.5 w-3.5 mr-1.5" />
              Reset
            </Button>
          </CardHeader>
          <CardContent className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden px-4 pt-0 sm:px-6">
            <fieldset disabled={saving || applyingPreset} className="flex min-h-0 min-w-0 flex-1 flex-col">
            <Tabs value={fineTuneTab} onValueChange={setFineTuneTab} className="flex min-h-0 min-w-0 flex-1 flex-col gap-3">
              <TabsList aria-label="Theme settings" className="flex h-auto w-full min-w-0 shrink-0 items-center justify-start gap-1 overflow-x-auto bg-muted/50 p-1">
                <TabsTrigger value="colors" className="shrink-0 gap-1.5 px-3">
                  <Palette className="h-3.5 w-3.5" />Colors
                </TabsTrigger>
                <TabsTrigger value="typography" className="shrink-0 gap-1.5 px-3">
                  <Type className="h-3.5 w-3.5" />Type
                </TabsTrigger>
                <TabsTrigger value="brand" className="shrink-0 gap-1.5 px-3">
                  <Sparkles className="h-3.5 w-3.5" />Brand
                </TabsTrigger>
                <TabsTrigger value="components" className="shrink-0 gap-1.5 px-3">
                  <SlidersHorizontal className="h-3.5 w-3.5" />UI
                </TabsTrigger>
                <TabsTrigger value="layout" className="shrink-0 gap-1.5 px-3">
                  <LayoutGrid className="h-3.5 w-3.5" />Layout
                </TabsTrigger>
                <TabsTrigger value="footer" className="shrink-0 gap-1.5 px-3">
                  <PanelBottom className="h-3.5 w-3.5" />Footer
                </TabsTrigger>
              </TabsList>

              <div className="min-h-0 min-w-0 flex-1 overflow-y-auto overscroll-contain pr-1 [scrollbar-gutter:stable]">
                <TabsContent value="colors" className="mt-0 outline-none">
                  <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-2">
                    <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-2 rounded-lg border border-border/70 bg-muted/20 p-3">
                      <Label>Color treatment</Label>
                      <Select
                        value={layout.colorMode || 'solid'}
                        disabled={!canEdit}
                        onValueChange={(v) => setLayout((prev) => ({ ...prev, colorMode: v }))}
                      >
                        <SelectTrigger><SelectValue /></SelectTrigger>
                        <SelectContent>
                          {options.colorModes.map((v) => (
                            <SelectItem key={v} value={v}>{COLOR_MODE_LABELS[v] || v}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <p className="text-[11px] text-muted-foreground">
                        Solid uses the primary color directly. Gradient blends the primary and accent colors.
                      </p>
                    </div>
                    <PageBackgroundField
                      value={tokens.pageBackgroundUrl || ''}
                      opacity={tokens.pageBackgroundOpacity || '25'}
                      disabled={!canEdit}
                      token={token}
                      canSave={canEdit}
                      onUploadChange={(delta) => setActiveUploads((count) => count + delta)}
                      onChange={(next) => setTokens((prev) => ({ ...prev, pageBackgroundUrl: next }))}
                      onOpacityChange={(next) => setTokens((prev) => ({ ...prev, pageBackgroundOpacity: next }))}
                    />
                    {[
                      {
                        title: 'Brand & atmosphere',
                        keys: ['background', 'backgroundGlow', 'primary', 'primaryGlow', 'ring'],
                      },
                      {
                        title: 'Surfaces & text',
                        keys: ['surface', 'card', 'foreground', 'heading', 'mutedForeground'],
                      },
                      {
                        title: 'Navbar & logo',
                        keys: ['navbarBackground', 'navbarForeground', 'navbarMuted', 'navbarAccent', 'logoBackground', 'logoBorder'],
                      },
                    ].map((group) => (
                      <details key={group.title} open className="group rounded-lg border border-border/70 bg-muted/10">
                        <summary className="cursor-pointer list-none px-3 py-2.5 text-xs font-semibold tracking-wide text-foreground">
                          <span className="flex items-center justify-between">
                            {group.title}
                            <span className="text-muted-foreground transition-transform group-open:rotate-180">⌄</span>
                          </span>
                        </summary>
                        <Separator />
                        <div className="grid gap-2 p-2">
                          {COLOR_FIELDS.filter((field) => group.keys.includes(field.key)).map((field) => (
                            <ColorPickerField
                              key={field.key}
                              label={field.label}
                              hint={field.hint}
                              value={tokens[field.key]}
                              disabled={!canEdit}
                              onChange={(next) => setTokens((prev) => ({ ...prev, [field.key]: next }))}
                            />
                          ))}
                        </div>
                      </details>
                    ))}
                  </div>
                </TabsContent>

                <TabsContent value="typography" className="mt-0 outline-none">
                  <div className="grid gap-3">
                    <div className="grid gap-2">
                      <Label>Display font</Label>
                      <Select value={tokens.fontDisplay} disabled={!canEdit} onValueChange={(v) => setTokens((prev) => ({ ...prev, fontDisplay: v }))}>
                        <SelectTrigger><SelectValue /></SelectTrigger>
                        <SelectContent>
                          {(displayFonts.length ? displayFonts : [{ id: 'Space Grotesk', label: 'Space Grotesk' }]).map((f) => (
                            <SelectItem key={f.id} value={f.id}>{f.label || f.id}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="grid gap-2">
                      <Label>Body font</Label>
                      <Select value={tokens.fontSans} disabled={!canEdit} onValueChange={(v) => setTokens((prev) => ({ ...prev, fontSans: v }))}>
                        <SelectTrigger><SelectValue /></SelectTrigger>
                        <SelectContent>
                          {(sansFonts.length ? sansFonts : [{ id: 'Inter', label: 'Inter' }]).map((f) => (
                            <SelectItem key={f.id} value={f.id}>{f.label || f.id}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="grid gap-2">
                      <Label>Heading weight</Label>
                      <Select value={layout.headingWeight || 'bold'} disabled={!canEdit} onValueChange={(v) => setLayout((prev) => ({ ...prev, headingWeight: v }))}>
                        <SelectTrigger><SelectValue /></SelectTrigger>
                        <SelectContent>
                          {options.headingWeights.map((v) => (
                            <SelectItem key={v} value={v}>{HEADING_WEIGHT_LABELS[v] || v}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="grid gap-2">
                      <Label>Font scale</Label>
                      <Select value={layout.fontScale} disabled={!canEdit} onValueChange={(v) => setLayout((prev) => ({ ...prev, fontScale: v }))}>
                        <SelectTrigger><SelectValue /></SelectTrigger>
                        <SelectContent>
                          {options.fontScales.map((v) => (
                            <SelectItem key={v} value={v}>{FONT_SCALE_LABELS[v] || v.toUpperCase()}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                </TabsContent>

                <TabsContent value="brand" className="mt-0 outline-none">
                  <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-3">
                    <CategoryBannerField
                      token={token}
                      canSave={canEdit && !saving && !applyingPreset}
                      drafts={categoryDrafts}
                      savedCategories={savedCategories}
                      onStage={handleStageCategoryBanner}
                      onUploadChange={(delta) => setActiveUploads((count) => count + delta)}
                    />
                    <LogoField
                      value={tokens.logoUrl || ''}
                      disabled={!canEdit}
                      token={token}
                      onUploadChange={(delta) => setActiveUploads((count) => count + delta)}
                      onChange={(next) => setTokens((prev) => ({ ...prev, logoUrl: next }))}
                    />
                    <div className="grid gap-2">
                      <Label>Logo container</Label>
                      <Select value={layout.logoStyle || 'framed'} disabled={!canEdit} onValueChange={(v) => setLayout((prev) => ({ ...prev, logoStyle: v }))}>
                        <SelectTrigger><SelectValue /></SelectTrigger>
                        <SelectContent>
                          {options.logoStyles.map((v) => (
                            <SelectItem key={v} value={v}>{LOGO_STYLE_LABELS[v] || v}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-1">
                      <LogoDimensionField
                        label="Logo width"
                        value={tokens.logoWidth || '3.75rem'}
                        disabled={!canEdit}
                        onChange={(value) => setTokens((prev) => ({ ...prev, logoWidth: value }))}
                      />
                      <LogoDimensionField
                        label="Logo height"
                        value={tokens.logoHeight || '3.75rem'}
                        disabled={!canEdit}
                        onChange={(value) => setTokens((prev) => ({ ...prev, logoHeight: value }))}
                      />
                    </div>
                    <div className="grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-1">
                      <div className="grid gap-2">
                        <Label>Logo fit</Label>
                        <Select value={layout.logoFit || 'contain'} disabled={!canEdit} onValueChange={(v) => setLayout((prev) => ({ ...prev, logoFit: v }))}>
                          <SelectTrigger><SelectValue /></SelectTrigger>
                          <SelectContent>
                            {options.logoFits.map((v) => (
                              <SelectItem key={v} value={v}>{LOGO_FIT_LABELS[v] || v}</SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                      <div className="grid gap-2">
                        <Label>Logo padding</Label>
                        <Select value={layout.logoPadding || 'small'} disabled={!canEdit} onValueChange={(v) => setLayout((prev) => ({ ...prev, logoPadding: v }))}>
                          <SelectTrigger><SelectValue /></SelectTrigger>
                          <SelectContent>
                            {options.logoPaddings.map((v) => (
                              <SelectItem key={v} value={v}>{LOGO_PADDING_LABELS[v] || v}</SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                    </div>
                  </div>
                </TabsContent>

                <TabsContent value="components" className="mt-0 outline-none">
                  <div className="grid gap-3">
                    <div className="grid gap-2">
                      <Label>Corner roundness</Label>
                      <Select
                        value={tokens.radius}
                        disabled={!canEdit}
                        onValueChange={(v) => setTokens((prev) => ({ ...prev, radius: v }))}
                      >
                        <SelectTrigger><SelectValue /></SelectTrigger>
                        <SelectContent>
                          {!RADIUS_OPTIONS.some((o) => o.value === tokens.radius) ? (
                            <SelectItem value={tokens.radius}>Custom ({tokens.radius})</SelectItem>
                          ) : null}
                          {RADIUS_OPTIONS.map((o) => (<SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="grid gap-2">
                      <Label>Button shape</Label>
                      <Select value={layout.buttonStyle || 'pill'} disabled={!canEdit} onValueChange={(v) => setLayout((prev) => ({ ...prev, buttonStyle: v }))}>
                        <SelectTrigger><SelectValue /></SelectTrigger>
                        <SelectContent>
                          {options.buttonStyles.map((v) => (
                            <SelectItem key={v} value={v}>{BUTTON_STYLE_LABELS[v] || v}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="grid gap-2">
                      <Label>Card style</Label>
                      <Select value={layout.cardStyle || 'elevated'} disabled={!canEdit} onValueChange={(v) => setLayout((prev) => ({ ...prev, cardStyle: v }))}>
                        <SelectTrigger><SelectValue /></SelectTrigger>
                        <SelectContent>
                          {options.cardStyles.map((v) => (
                            <SelectItem key={v} value={v}>{CARD_STYLE_LABELS[v] || v}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="grid gap-2">
                      <Label>Card layout</Label>
                      <Select value={layout.cardLayout || 'classic'} disabled={!canEdit} onValueChange={(v) => setLayout((prev) => ({ ...prev, cardLayout: v }))}>
                        <SelectTrigger><SelectValue /></SelectTrigger>
                        <SelectContent>
                          {options.cardLayouts.map((v) => (
                            <SelectItem key={v} value={v}>{CARD_LAYOUT_LABELS[v] || v}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                </TabsContent>

                <TabsContent value="footer" className="mt-0 outline-none">
                  <div className="grid gap-3">
                    <p className="text-xs text-muted-foreground">
                      Leave a field empty to use the default (Order Tracking settings). Changes preview live.
                    </p>
                    <div className="grid gap-2">
                      <Label>Footer style</Label>
                      <Select value={layout.footerStyle || 'columns'} disabled={!canEdit} onValueChange={(v) => setLayout((prev) => ({ ...prev, footerStyle: v }))}>
                        <SelectTrigger><SelectValue /></SelectTrigger>
                        <SelectContent>
                          {options.footerStyles.map((v) => (
                            <SelectItem key={v} value={v}>{FOOTER_STYLE_LABELS[v] || v}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
                      {FOOTER_TOGGLES.map(({ key, label }) => (
                        <label key={key} className="flex items-center justify-between gap-2 rounded-lg border border-border/70 bg-muted/15 px-3 py-2 text-sm">
                          {label}
                          <input
                            type="checkbox"
                            className="h-4 w-4 accent-primary"
                            checked={layout[key] !== 'hide'}
                            disabled={!canEdit}
                            onChange={(e) => setLayout((prev) => ({ ...prev, [key]: e.target.checked ? 'show' : 'hide' }))}
                          />
                        </label>
                      ))}
                    </div>
                    <div className="grid gap-3 rounded-lg border border-border/70 p-3">
                      <p className="text-sm font-medium">Footer logo adjustment</p>
                      <p className="text-xs text-muted-foreground">Uses the logo from Brand. Default size depends on the footer layout.</p>
                      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
                        {[
                          { key: 'footerLogoWidth', label: 'Footer logo width' },
                          { key: 'footerLogoHeight', label: 'Footer logo height' },
                        ].map(({ key, label }) => (
                          <div key={key} className="grid gap-1">
                            <LogoDimensionField
                              label={label}
                              value={tokens[key] || (layout.footerStyle === 'minimal' ? '3rem' : '4rem')}
                              disabled={!canEdit}
                              onChange={(value) => setTokens((prev) => ({ ...prev, [key]: value }))}
                            />
                            {tokens[key] ? (
                              <button type="button" className="justify-self-end text-xs text-muted-foreground underline" disabled={!canEdit} onClick={() => setTokens((prev) => ({ ...prev, [key]: '' }))}>
                                Use layout default
                              </button>
                            ) : <span className="text-xs text-muted-foreground">Using layout default</span>}
                          </div>
                        ))}
                      </div>
                      {[
                        { key: 'footerLogoStyle', label: 'Footer logo container', fallback: 'framed', values: options.logoStyles, labels: LOGO_STYLE_LABELS },
                        { key: 'footerLogoFit', label: 'Footer logo fit', fallback: 'contain', values: options.logoFits, labels: LOGO_FIT_LABELS },
                        { key: 'footerLogoPadding', label: 'Footer logo padding', fallback: 'small', values: options.logoPaddings, labels: LOGO_PADDING_LABELS },
                      ].map(({ key, label, fallback, values, labels }) => (
                        <div key={key} className="grid gap-2">
                          <Label>{label}</Label>
                          <Select value={layout[key] || fallback} disabled={!canEdit} onValueChange={(value) => setLayout((prev) => ({ ...prev, [key]: value }))}>
                            <SelectTrigger aria-label={label}><SelectValue /></SelectTrigger>
                            <SelectContent>
                              {values.map((value) => <SelectItem key={value} value={value}>{labels[value] || value}</SelectItem>)}
                            </SelectContent>
                          </Select>
                        </div>
                      ))}
                    </div>
                    {FOOTER_TEXT_FIELDS.map(({ key, label, placeholder, max }) => (
                      <div key={key} className="grid gap-2">
                        <Label>{label}</Label>
                        <Input
                          value={tokens[key] || ''}
                          disabled={!canEdit}
                          maxLength={max}
                          placeholder={placeholder}
                          onChange={(e) => setTokens((prev) => ({ ...prev, [key]: e.target.value }))}
                        />
                      </div>
                    ))}
                    {FOOTER_SOCIAL_FIELDS.map(({ key, label }) => {
                      const invalid = Boolean(tokens[key]) && !isHttpUrl(tokens[key])
                      return (
                        <div key={key} className="grid gap-2">
                          <Label>{label}</Label>
                          <Input
                            value={tokens[key] || ''}
                            disabled={!canEdit}
                            placeholder="https://"
                            aria-invalid={invalid}
                            onChange={(e) => setTokens((prev) => ({ ...prev, [key]: e.target.value }))}
                          />
                          {invalid ? <p className="text-xs text-destructive">Must start with http:// or https://</p> : null}
                        </div>
                      )
                    })}
                    {[
                      { key: 'footerBackground', label: 'Footer background' },
                      { key: 'footerForeground', label: 'Footer text' },
                    ].map(({ key, label }) => (
                      <div key={key} className="grid gap-1">
                        <ColorPickerField
                          label={label}
                          hint={tokens[key] ? undefined : 'Using theme default'}
                          value={tokens[key]}
                          disabled={!canEdit}
                          onChange={(next) => setTokens((prev) => ({ ...prev, [key]: next }))}
                        />
                        {tokens[key] ? (
                          <button
                            type="button"
                            className="justify-self-end text-xs text-muted-foreground underline"
                            disabled={!canEdit}
                            onClick={() => setTokens((prev) => ({ ...prev, [key]: '' }))}
                          >
                            Use theme default
                          </button>
                        ) : null}
                      </div>
                    ))}
                  </div>
                </TabsContent>

                <TabsContent value="layout" className="mt-0 outline-none">
                  <div className="grid gap-3">
                    <div className="grid gap-2">
                      <Label>Hero layout</Label>
                      <Select value={layout.heroStyle} disabled={!canEdit} onValueChange={(v) => setLayout((prev) => ({ ...prev, heroStyle: v }))}>
                        <SelectTrigger><SelectValue /></SelectTrigger>
                        <SelectContent>
                          {options.heroStyles.map((v) => (<SelectItem key={v} value={v}>{HERO_STYLE_LABELS[v] || v}</SelectItem>))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="grid gap-2">
                      <div className="flex items-center justify-between gap-2">
                        <Label htmlFor="hero-max-width">Hero maximum width (desktop)</Label>
                        <span className="text-xs text-muted-foreground">{tokens.heroMaxWidth || 'Layout default'}</span>
                      </div>
                      <input
                        id="hero-max-width"
                        type="range"
                        min="320"
                        max="2560"
                        step="10"
                        value={tokens.heroMaxWidth ? Number.parseInt(tokens.heroMaxWidth, 10) : 1280}
                        disabled={!canEdit}
                        onChange={(event) => setTokens((prev) => ({ ...prev, heroMaxWidth: `${event.target.value}px` }))}
                        className="w-full accent-primary"
                      />
                      <p className="text-xs text-muted-foreground">320–2560px. The hero fits smaller screens automatically.</p>
                      <button
                        type="button"
                        className="justify-self-end text-xs text-muted-foreground underline"
                        disabled={!canEdit}
                        onClick={() => setTokens((prev) => ({ ...prev, heroMaxWidth: prev.heroMaxWidth ? '' : '1280px' }))}
                      >
                        {tokens.heroMaxWidth ? 'Use layout default' : 'Set custom width'}
                      </button>
                    </div>
                    <div className="grid gap-2">
                      <div className="flex items-center justify-between gap-2">
                        <Label htmlFor="hero-height">Hero height (desktop)</Label>
                        <span className="text-xs text-muted-foreground">{tokens.heroHeight || 'Layout default'}</span>
                      </div>
                      <input
                        id="hero-height"
                        type="range"
                        min="120"
                        max="1000"
                        step="10"
                        value={tokens.heroHeight ? Number.parseInt(tokens.heroHeight, 10) : 400}
                        disabled={!canEdit}
                        onChange={(event) => setTokens((prev) => ({ ...prev, heroHeight: `${event.target.value}px` }))}
                        className="w-full accent-primary"
                      />
                      <p className="text-xs text-muted-foreground">120–1000px, limited to 80% of screen height.</p>
                      <button
                        type="button"
                        className="justify-self-end text-xs text-muted-foreground underline"
                        disabled={!canEdit}
                        onClick={() => setTokens((prev) => ({ ...prev, heroHeight: prev.heroHeight ? '' : '400px' }))}
                      >
                        {tokens.heroHeight ? 'Use layout default' : 'Set custom height'}
                      </button>
                    </div>
                    <div className="grid gap-2">
                      <div className="flex items-center justify-between gap-2">
                        <Label htmlFor="hero-mobile-max-width">Hero maximum width (mobile)</Label>
                        <span className="text-xs text-muted-foreground">{tokens.heroMobileMaxWidth || 'Desktop / layout default'}</span>
                      </div>
                      <input
                        id="hero-mobile-max-width"
                        type="range"
                        min="320"
                        max="640"
                        step="10"
                        value={tokens.heroMobileMaxWidth ? Number.parseInt(tokens.heroMobileMaxWidth, 10) : 320}
                        disabled={!canEdit}
                        onChange={(event) => {
                          setPreviewDevice('mobile')
                          setTokens((prev) => ({ ...prev, heroMobileMaxWidth: `${event.target.value}px` }))
                        }}
                        className="w-full accent-primary"
                      />
                      <p className="text-xs text-muted-foreground">320–640px, applied below 640px. Widths larger than the screen fill the available space.</p>
                      <button
                        type="button"
                        className="justify-self-end text-xs text-muted-foreground underline"
                        disabled={!canEdit}
                        onClick={() => {
                          setPreviewDevice('mobile')
                          setTokens((prev) => ({ ...prev, heroMobileMaxWidth: prev.heroMobileMaxWidth ? '' : '320px' }))
                        }}
                      >
                        {tokens.heroMobileMaxWidth ? 'Use desktop / layout default' : 'Set custom mobile width'}
                      </button>
                    </div>
                    <div className="grid gap-2">
                      <div className="flex items-center justify-between gap-2">
                        <Label htmlFor="hero-mobile-height">Hero height (mobile)</Label>
                        <span className="text-xs text-muted-foreground">{tokens.heroMobileHeight || 'Desktop / layout default'}</span>
                      </div>
                      <input
                        id="hero-mobile-height"
                        type="range"
                        min="120"
                        max="1000"
                        step="10"
                        value={tokens.heroMobileHeight ? Number.parseInt(tokens.heroMobileHeight, 10) : 240}
                        disabled={!canEdit}
                        onChange={(event) => {
                          setPreviewDevice('mobile')
                          setTokens((prev) => ({ ...prev, heroMobileHeight: `${event.target.value}px` }))
                        }}
                        className="w-full accent-primary"
                      />
                      <p className="text-xs text-muted-foreground">120–1000px, applied below 640px and limited to 80% of screen height.</p>
                      <button
                        type="button"
                        className="justify-self-end text-xs text-muted-foreground underline"
                        disabled={!canEdit}
                        onClick={() => {
                          setPreviewDevice('mobile')
                          setTokens((prev) => ({ ...prev, heroMobileHeight: prev.heroMobileHeight ? '' : '240px' }))
                        }}
                      >
                        {tokens.heroMobileHeight ? 'Use desktop / layout default' : 'Set custom mobile height'}
                      </button>
                    </div>
                    <div className="grid gap-2">
                      <Label>Nav style</Label>
                      <Select value={layout.navStyle} disabled={!canEdit} onValueChange={(v) => setLayout((prev) => ({ ...prev, navStyle: v }))}>
                        <SelectTrigger><SelectValue /></SelectTrigger>
                        <SelectContent>
                          {options.navStyles.map((v) => (<SelectItem key={v} value={v}>{NAV_STYLE_LABELS[v] || v}</SelectItem>))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="grid gap-2">
                      <Label>Spacing density</Label>
                      <Select value={layout.density} disabled={!canEdit} onValueChange={(v) => setLayout((prev) => ({ ...prev, density: v }))}>
                        <SelectTrigger><SelectValue /></SelectTrigger>
                        <SelectContent>
                          {options.densities.map((v) => (<SelectItem key={v} value={v}>{DENSITY_LABELS[v] || v}</SelectItem>))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="grid gap-2">
                      <Label>Page width</Label>
                      <Select value={layout.pageWidth || 'standard'} disabled={!canEdit} onValueChange={(v) => setLayout((prev) => ({ ...prev, pageWidth: v }))}>
                        <SelectTrigger><SelectValue /></SelectTrigger>
                        <SelectContent>
                          {options.pageWidths.map((v) => (
                            <SelectItem key={v} value={v}>{PAGE_WIDTH_LABELS[v] || v}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="grid gap-2">
                      <Label>Whole-site visual style</Label>
                      <Select value={layout.pageStyle || 'standard'} disabled={!canEdit} onValueChange={(v) => setLayout((prev) => ({ ...prev, pageStyle: v }))}>
                        <SelectTrigger><SelectValue /></SelectTrigger>
                        <SelectContent>
                          {options.pageStyles.map((v) => (
                            <SelectItem key={v} value={v}>{PAGE_STYLE_LABELS[v] || v}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="grid gap-2">
                      <Label>Product card layout</Label>
                      <Select value={layout.productLayout || 'grid'} disabled={!canEdit} onValueChange={(v) => setLayout((prev) => ({ ...prev, productLayout: v }))}>
                        <SelectTrigger><SelectValue /></SelectTrigger>
                        <SelectContent>
                          {options.productLayouts.map((v) => (
                            <SelectItem key={v} value={v}>{PRODUCT_LAYOUT_LABELS[v] || v}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="grid gap-2">
                      <Label>Desktop product columns</Label>
                      <Select value={layout.productColumns || 'auto'} disabled={!canEdit} onValueChange={(v) => setLayout((prev) => ({ ...prev, productColumns: v }))}>
                        <SelectTrigger aria-label="Desktop product columns"><SelectValue /></SelectTrigger>
                        <SelectContent>
                          {options.productColumns.map((v) => (
                            <SelectItem key={v} value={v}>{PRODUCT_COLUMN_LABELS[v] || v}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <p className="text-[11px] text-muted-foreground">Applies at desktop widths. Mobile stays at two columns.</p>
                    </div>
                    <div className="grid gap-2">
                      <Label>Hot deals layout</Label>
                      <Select
                        value={layout.hotDealLayout || 'classic'}
                        disabled={!canEdit}
                        onValueChange={(v) => setLayout((prev) => ({ ...prev, hotDealLayout: v }))}
                      >
                        <SelectTrigger><SelectValue /></SelectTrigger>
                        <SelectContent>
                          {options.hotDealLayouts.map((v) => (
                            <SelectItem key={v} value={v}>{HOT_DEAL_LAYOUT_LABELS[v] || v}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="grid gap-2">
                      <div>
                        <Label>Homepage section order</Label>
                        <p className="mt-1 text-[11px] text-muted-foreground">
                          Use the arrows to choose the order shown on the storefront.
                        </p>
                      </div>
                      <ol className="grid gap-1">
                        {orderedSections.map((sectionId, index) => {
                          const section = SECTION_ORDER_OPTIONS.find((item) => item.id === sectionId)
                          if (!section) return null
                          return (
                            <li
                              key={section.id}
                              className="flex items-center gap-2 rounded-md border border-border/70 px-2 py-1.5"
                            >
                              <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-muted text-xs font-medium">
                                {index + 1}
                              </span>
                              <span className="min-w-0 flex-1 text-sm">{section.label}</span>
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                className="h-7 w-7"
                                aria-label={`Move ${section.label} up`}
                                disabled={!canEdit || index === 0}
                                onClick={() => moveSection(section.id, -1)}
                              >
                                <ArrowUp className="h-4 w-4" />
                              </Button>
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                className="h-7 w-7"
                                aria-label={`Move ${section.label} down`}
                                disabled={!canEdit || index === orderedSections.length - 1}
                                onClick={() => moveSection(section.id, 1)}
                              >
                                <ArrowDown className="h-4 w-4" />
                              </Button>
                            </li>
                          )
                        })}
                      </ol>
                    </div>
                  </div>
                </TabsContent>
              </div>

              <div className="shrink-0 border-t pt-3">
                <Button type="button" className="w-full" onClick={handleSave} disabled={!canEdit || saving || applyingPreset || activeUploads > 0 || !isDirty}>
                  {saving ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" />Saving…</> : activeUploads > 0 ? 'Uploading image…' : isDirty ? 'Save changes' : 'No changes'}
                </Button>
              </div>
            </Tabs>
            </fieldset>
          </CardContent>
        </Card>

        <Card className="min-w-0 overflow-hidden lg:sticky lg:top-16 lg:flex lg:h-[calc(100vh-5.5rem)] lg:flex-col">
          <CardHeader className="flex shrink-0 flex-row items-start justify-between gap-3 space-y-0 pb-3">
            <div>
              <CardTitle className="text-base">Live storefront</CardTitle>
              <CardDescription>
                {previewDevice === 'mobile' ? 'Mobile' : 'Desktop'} preview — theme drafts appear here; the public website updates after saving.
                {!apiBranchParams(selectedBranchId).branchId && ' Select a branch in the admin or preview to see its categories and menu.'}
              </CardDescription>
            </div>
            <div className="flex gap-1.5 shrink-0">
              <Button type="button" variant={previewDevice === 'desktop' ? 'secondary' : 'outline'} size="icon" onClick={() => setPreviewDevice('desktop')} title="Desktop preview" aria-label="Desktop preview" aria-pressed={previewDevice === 'desktop'}>
                <Monitor className="h-4 w-4" />
              </Button>
              <Button type="button" variant={previewDevice === 'mobile' ? 'secondary' : 'outline'} size="icon" onClick={() => setPreviewDevice('mobile')} title="Mobile preview" aria-label="Mobile preview" aria-pressed={previewDevice === 'mobile'}>
                <Smartphone className="h-4 w-4" />
              </Button>
              <Button type="button" variant="outline" size="icon" onClick={reloadPreview} title="Reload preview">
                <RefreshCw className="h-4 w-4" />
              </Button>
              <Button type="button" variant="outline" size="icon" asChild title="Open website">
                <a href={WEBSITE_URL} target="_blank" rel="noreferrer"><ExternalLink className="h-4 w-4" /></a>
              </Button>
            </div>
          </CardHeader>
          <CardContent className="flex min-h-0 flex-1 flex-col p-0">
            <div className="min-h-[420px] flex-1 border-t">
              <LiveSitePreview
                iframeRef={iframeRef}
                iframeKey={iframeKey}
                src={WEBSITE_URL}
                loaded={iframeLoaded}
                ready={iframeReady}
                timedOut={previewTimedOut}
                onLoad={handlePreviewLoad}
                onReload={reloadPreview}
                device={previewDevice}
              />
            </div>
            <p className="shrink-0 border-t px-4 py-2 text-[11px] text-muted-foreground">Preview URL: {WEBSITE_URL}</p>
          </CardContent>
        </Card>
      </div>
      <ConfirmDialog
        open={Boolean(pendingAction)}
        onOpenChange={(open) => { if (!open) setPendingAction(null) }}
        title="Select a different preset?"
        description="This replaces unsaved theme changes in the editor. Save your changes first if you want to keep them."
        confirmLabel="Select preset"
        variant="default"
        onConfirm={() => {
          if (pendingAction?.type === 'theme') selectPreset(pendingAction.preset)
          else if (pendingAction?.type === 'layout') selectLayoutPreset(pendingAction.preset)
        }}
      />
    </div>
  )
}