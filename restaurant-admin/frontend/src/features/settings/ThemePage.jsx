import { useEffect, useMemo, useRef, useState } from 'react'
import { toast } from 'sonner'
import { Check, ExternalLink, Loader2, RefreshCw, RotateCcw } from 'lucide-react'
import { PageHeader } from '@/components/shared/PageHeader'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { useAppSelector } from '@/store/hooks'
import { selectAuth } from '@/store/selectors'
import { fetchThemeSettings, updateThemeSettings } from '@/lib/api'
import { usePermission } from '@/hooks/usePermission'
import { cn } from '@/lib/utils'

const WEBSITE_URL = (import.meta.env.VITE_WEBSITE_URL || 'http://localhost:8080').replace(/\/$/, '')
const PREVIEW_MESSAGE = 'restaurant-theme-preview'

const emptyTokens = {
  primary: '',
  primaryGlow: '',
  background: '',
  backgroundGlow: '',
  surface: '',
  card: '',
  foreground: '',
  mutedForeground: '',
  border: '',
  ring: '',
  fontDisplay: 'Space Grotesk',
  fontSans: 'Inter',
  radius: '0.75rem',
}

const emptyLayout = {
  heroStyle: 'inset',
  navStyle: 'tall',
  density: 'comfortable',
  fontScale: 'md',
  buttonStyle: 'pill',
  cardStyle: 'elevated',
  headingWeight: 'bold',
}

const FONT_SCALE_LABELS = {
  xs: 'Extra small',
  sm: 'Small',
  md: 'Medium',
  lg: 'Large',
  xl: 'Extra large',
  '2xl': 'Huge',
}
const BUTTON_STYLE_LABELS = {
  pill: 'Pill',
  soft: 'Soft pill',
  rounded: 'Rounded',
  square: 'Square',
  sharp: 'Sharp',
}
const CARD_STYLE_LABELS = {
  elevated: 'Elevated',
  soft: 'Soft shadow',
  flat: 'Flat',
  outline: 'Outline',
  glass: 'Glass',
}
const HEADING_WEIGHT_LABELS = {
  regular: 'Regular',
  medium: 'Medium',
  semibold: 'Semibold',
  bold: 'Bold',
  black: 'Extra bold',
}
const DENSITY_LABELS = {
  dense: 'Dense',
  compact: 'Compact',
  comfortable: 'Comfortable',
  airy: 'Airy',
  spacious: 'Spacious',
}
const HERO_STYLE_LABELS = {
  inset: 'Inset carousel',
  fullBleed: 'Full bleed',
  framed: 'Framed spotlight',
  cinematic: 'Cinematic wide',
  compact: 'Compact banner',
}
const NAV_STYLE_LABELS = {
  tall: 'Tall',
  comfortable: 'Comfortable',
  compact: 'Compact sticky',
  minimal: 'Minimal',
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

// ✅ Expanded Prebuilt Layout Presets for massive variety
const DEFAULT_PRESETS = [
  {
    id: 'midnight_ember',
    name: 'Midnight Ember',
    vibe: 'Dark, bold, high-contrast red and charcoal.',
    tokens: {
      background: '#0a0a0a', backgroundGlow: '#331111', primary: '#e11d48', 
      primaryGlow: '#f43f5e', surface: '#171717', card: '#262626', 
      foreground: '#fafafa', mutedForeground: '#a3a3a3', radius: '0.75rem'
    },
    layout: {
      heroStyle: 'inset', navStyle: 'tall', density: 'comfortable', 
      fontScale: 'md', buttonStyle: 'pill', cardStyle: 'elevated', headingWeight: 'bold'
    },
    swatches: { background: '#0a0a0a', backgroundGlow: '#331111', primary: '#e11d48', surface: '#171717' }
  },
  {
    id: 'coastal_breeze',
    name: 'Coastal Breeze',
    vibe: 'Airy, light, and clean with soft blues.',
    tokens: {
      background: '#f8fafc', backgroundGlow: '#e0f2fe', primary: '#0284c7', 
      primaryGlow: '#38bdf8', surface: '#ffffff', card: '#ffffff', 
      foreground: '#0f172a', mutedForeground: '#64748b', radius: '1rem'
    },
    layout: {
      heroStyle: 'fullBleed', navStyle: 'minimal', density: 'airy', 
      fontScale: 'lg', buttonStyle: 'rounded', cardStyle: 'soft', headingWeight: 'medium'
    },
    swatches: { background: '#f8fafc', backgroundGlow: '#e0f2fe', primary: '#0284c7', surface: '#ffffff' }
  },
  {
    id: 'warm_bistro',
    name: 'Warm Bistro',
    vibe: 'Cozy, inviting, with warm wood and amber tones.',
    tokens: {
      background: '#fffbeb', backgroundGlow: '#fef3c7', primary: '#d97706', 
      primaryGlow: '#fbbf24', surface: '#fef3c7', card: '#ffffff', 
      foreground: '#451a03', mutedForeground: '#78716c', radius: '0.5rem'
    },
    layout: {
      heroStyle: 'framed', navStyle: 'comfortable', density: 'spacious', 
      fontScale: 'md', buttonStyle: 'sharp', cardStyle: 'outline', headingWeight: 'semibold'
    },
    swatches: { background: '#fffbeb', backgroundGlow: '#fef3c7', primary: '#d97706', surface: '#fef3c7' }
  },
  {
    id: 'mint_modern',
    name: 'Mint Modern',
    vibe: 'Fresh, modern, and bright with neon accents.',
    tokens: {
      background: '#ffffff', backgroundGlow: '#ccfbf1', primary: '#0d9488', 
      primaryGlow: '#2dd4bf', surface: '#f3f4f6', card: '#ffffff', 
      foreground: '#111827', mutedForeground: '#6b7280', radius: '1.5rem'
    },
    layout: {
      heroStyle: 'cinematic', navStyle: 'compact', density: 'dense', 
      fontScale: 'sm', buttonStyle: 'soft', cardStyle: 'glass', headingWeight: 'regular'
    },
    swatches: { background: '#ffffff', backgroundGlow: '#ccfbf1', primary: '#0d9488', surface: '#f3f4f6' }
  },
  {
    id: 'royal_night',
    name: 'Royal Night',
    vibe: 'Deep, luxurious purples with a premium feel.',
    tokens: {
      background: '#171717', backgroundGlow: '#2e1065', primary: '#8b5cf6', 
      primaryGlow: '#a78bfa', surface: '#262626', card: '#171717', 
      foreground: '#f5f3ff', mutedForeground: '#a1a1aa', radius: '0.35rem'
    },
    layout: {
      heroStyle: 'compact', navStyle: 'minimal', density: 'comfortable', 
      fontScale: 'lg', buttonStyle: 'square', cardStyle: 'flat', headingWeight: 'black'
    },
    swatches: { background: '#171717', backgroundGlow: '#2e1065', primary: '#8b5cf6', surface: '#262626' }
  },
  {
    id: 'matcha_zen',
    name: 'Matcha Zen',
    vibe: 'Calm, organic matcha greens with earthy tones.',
    tokens: {
      background: '#f2f7f2', backgroundGlow: '#d1e8d1', primary: '#2e7d32', 
      primaryGlow: '#4caf50', surface: '#ffffff', card: '#ffffff', 
      foreground: '#1b5e20', mutedForeground: '#558b2f', radius: '0.55rem'
    },
    layout: {
      heroStyle: 'framed', navStyle: 'comfortable', density: 'airy', 
      fontScale: 'md', buttonStyle: 'rounded', cardStyle: 'soft', headingWeight: 'semibold'
    },
    swatches: { background: '#f2f7f2', backgroundGlow: '#d1e8d1', primary: '#2e7d32', surface: '#ffffff' }
  },
  {
    id: 'sunset_peach',
    name: 'Sunset Peach',
    vibe: 'Warm, vibrant peach and coral gradients.',
    tokens: {
      background: '#fff5f5', backgroundGlow: '#fed7d7', primary: '#e53e3e', 
      primaryGlow: '#fc8181', surface: '#ffffff', card: '#ffffff', 
      foreground: '#2d3748', mutedForeground: '#718096', radius: '1.35rem'
    },
    layout: {
      heroStyle: 'fullBleed', navStyle: 'tall', density: 'comfortable', 
      fontScale: 'lg', buttonStyle: 'pill', cardStyle: 'elevated', headingWeight: 'bold'
    },
    swatches: { background: '#fff5f5', backgroundGlow: '#fed7d7', primary: '#e53e3e', surface: '#ffffff' }
  },
  {
    id: 'monochrome',
    name: 'Minimal Mono',
    vibe: 'Stark, brutalist, and ultra-minimal black & white.',
    tokens: {
      background: '#ffffff', backgroundGlow: '#f5f5f5', primary: '#000000', 
      primaryGlow: '#333333', surface: '#fafafa', card: '#ffffff', 
      foreground: '#000000', mutedForeground: '#737373', radius: '0.2rem'
    },
    layout: {
      heroStyle: 'compact', navStyle: 'minimal', density: 'dense', 
      fontScale: 'sm', buttonStyle: 'sharp', cardStyle: 'outline', headingWeight: 'black'
    },
    swatches: { background: '#ffffff', backgroundGlow: '#f5f5f5', primary: '#000000', surface: '#fafafa' }
  },
  {
    id: 'ocean_depth',
    name: 'Ocean Depth',
    vibe: 'Immersive deep sea blues and vibrant cyan.',
    tokens: {
      background: '#041a2f', backgroundGlow: '#082f49', primary: '#06b6d4', 
      primaryGlow: '#22d3ee', surface: '#0c4a6e', card: '#0a3a56', 
      foreground: '#f0f9ff', mutedForeground: '#7dd3fc', radius: '0.7rem'
    },
    layout: {
      heroStyle: 'cinematic', navStyle: 'compact', density: 'spacious', 
      fontScale: 'xl', buttonStyle: 'rounded', cardStyle: 'glass', headingWeight: 'bold'
    },
    swatches: { background: '#041a2f', backgroundGlow: '#082f49', primary: '#06b6d4', surface: '#0c4a6e' }
  },
  {
    id: 'lavender_dream',
    name: 'Lavender Dream',
    vibe: 'Soft, dreamy pastels with a gentle purple hue.',
    tokens: {
      background: '#faf5ff', backgroundGlow: '#f3e8ff', primary: '#9333ea', 
      primaryGlow: '#c084fc', surface: '#ffffff', card: '#ffffff', 
      foreground: '#3b0764', mutedForeground: '#7e22ce', radius: '1.75rem'
    },
    layout: {
      heroStyle: 'inset', navStyle: 'tall', density: 'airy', 
      fontScale: 'lg', buttonStyle: 'soft', cardStyle: 'elevated', headingWeight: 'medium'
    },
    swatches: { background: '#faf5ff', backgroundGlow: '#f3e8ff', primary: '#9333ea', surface: '#ffffff' }
  }
]

function themeRadiusLabel(radius) {
  return RADIUS_OPTIONS.find((o) => o.value === radius)?.label || radius || 'Soft'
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
        background: `radial-gradient(ellipse 90% 80% at 15% 0%, ${tokens.backgroundGlow || tokens.primary || '#c44'}66, transparent 55%), radial-gradient(ellipse 70% 60% at 90% 20%, ${tokens.primary || '#e11'}33, transparent 50%), ${tokens.background || '#0a0a0a'}`,
        color: tokens.foreground || '#fff',
        fontFamily: `"${tokens.fontSans || 'Inter'}", system-ui, sans-serif`,
      }}
    >
      <div
        className="flex flex-wrap items-center justify-between gap-3 border-b px-4 py-3"
        style={{
          background: tokens.surface || '#151515',
          borderColor: 'rgba(255,255,255,0.08)',
          minHeight: layout.navStyle === 'compact' ? 48 : 58,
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
          <p style={{ color: tokens.mutedForeground || '#aaa', fontSize: 11, marginTop: 2 }}>
            {presetName ? `${presetName} · ` : ''}Live summary of colors, type, UI, and layout
          </p>
        </div>
        <span
          className="inline-flex items-center px-3 py-1.5 text-[11px] font-semibold"
          style={{
            background: `linear-gradient(135deg, ${tokens.primary || '#e11'}, ${tokens.primaryGlow || tokens.primary || '#f44'})`,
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
                background: `linear-gradient(135deg, ${tokens.primary || '#e11'}, ${tokens.primaryGlow || tokens.primary || '#f44'})`,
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
  { key: 'mutedForeground', label: 'Secondary text', hint: 'Hints & captions' },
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
    // Canvas normalizes oklch / hsl / rgb even when getComputedStyle returns non-rgb.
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
        'flex items-center gap-2.5 rounded-lg border border-border/70 bg-muted/15 px-2.5 py-2 transition',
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

const PREVIEW_DESKTOP_WIDTH = 1280

function LiveSitePreview({ iframeRef, iframeKey, src, ready, onReady }) {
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

  const scale = box.w > 0 ? box.w / PREVIEW_DESKTOP_WIDTH : 1
  const iframeHeight = box.h > 0 ? Math.max(box.h / Math.max(scale, 0.01), 900) : 900

  return (
    <div ref={boxRef} className="relative h-full min-h-[420px] w-full overflow-hidden bg-muted/40">
      {!ready ? (
        <div className="absolute inset-0 z-10 flex items-center justify-center bg-background/60 backdrop-blur-[1px]">
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
        </div>
      ) : null}
      <iframe
        key={iframeKey}
        ref={iframeRef}
        title="Restaurant website theme preview"
        src={src}
        onLoad={onReady}
        className="absolute left-0 top-0 origin-top-left border-0 bg-background"
        style={{
          width: PREVIEW_DESKTOP_WIDTH,
          height: iframeHeight,
          transform: `scale(${scale})`,
        }}
      />
    </div>
  )
}

export default function ThemePage() {
  const { token } = useAppSelector(selectAuth)
  const { canManage } = usePermission()
  const canEdit = canManage('settings')
  const iframeRef = useRef(null)

  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [iframeKey, setIframeKey] = useState(0)
  const [iframeReady, setIframeReady] = useState(false)
  const [presetId, setPresetId] = useState('midnight_ember')
  const [tokens, setTokens] = useState(emptyTokens)
  const [layout, setLayout] = useState(emptyLayout)
  
  // ✅ Initialize presets with DEFAULT_PRESETS so they show instantly
  const [presets, setPresets] = useState(DEFAULT_PRESETS)
  
  const [fontAllowlist, setFontAllowlist] = useState([])
  const [options, setOptions] = useState({
    heroStyles: ['inset', 'fullBleed', 'framed', 'cinematic', 'compact'],
    navStyles: ['tall', 'comfortable', 'compact', 'minimal'],
    densities: ['dense', 'compact', 'comfortable', 'airy', 'spacious'],
    fontScales: ['xs', 'sm', 'md', 'lg', 'xl', '2xl'],
    buttonStyles: ['pill', 'soft', 'rounded', 'square', 'sharp'],
    cardStyles: ['elevated', 'soft', 'flat', 'outline', 'glass'],
    headingWeights: ['regular', 'medium', 'semibold', 'bold', 'black'],
  })
  const [fineTuneTab, setFineTuneTab] = useState('colors')

  const draftTheme = useMemo(
    () => ({ presetId, tokens, layout }),
    [presetId, tokens, layout],
  )

  const applyPayload = (settings) => {
    setPresetId(settings.presetId || 'midnight_ember')
    setTokens({ ...emptyTokens, ...(settings.tokens || {}) })
    setLayout({ ...emptyLayout, ...(settings.layout || {}) })
    
    // ✅ Fallback to DEFAULT_PRESETS if API returns empty or nothing
    setPresets(settings.presets?.length ? settings.presets : DEFAULT_PRESETS)
    
    setFontAllowlist(settings.fontAllowlist || [])
    if (settings.options) setOptions(settings.options)
  }

  useEffect(() => {
    let cancelled = false
    ;(async () => {
      try {
        const settings = await fetchThemeSettings(token)
        if (!cancelled) applyPayload(settings)
      } catch (err) {
        if (!cancelled) toast.error(err.message || 'Failed to load theme')
      } finally {
        if (!cancelled) setLoading(false)
      }
    })()
    return () => {
      cancelled = true
    }
  }, [token])

  // Push live drafts into the website iframe (unsaved changes too).
  useEffect(() => {
    if (!iframeReady || loading) return
    const frame = iframeRef.current
    if (!frame?.contentWindow) return
    const timer = setTimeout(() => {
      try {
        frame.contentWindow.postMessage(
          { type: PREVIEW_MESSAGE, theme: draftTheme },
          WEBSITE_URL,
        )
      } catch {
        /* cross-origin / not ready */
      }
    }, 180)
    return () => clearTimeout(timer)
  }, [draftTheme, iframeReady, loading, iframeKey])

  const selectedPreset = useMemo(
    () => presets.find((p) => p.id === presetId) || null,
    [presets, presetId],
  )

  const displayFonts = fontAllowlist.filter((f) => f.role === 'display' || f.role === 'both')
  const sansFonts = fontAllowlist.filter((f) => f.role === 'sans' || f.role === 'both')

  const selectPreset = (id) => {
    const preset = presets.find((p) => p.id === id)
    if (!preset) return
    setPresetId(id)
    setTokens({ ...emptyTokens, ...preset.tokens })
    setLayout({ ...emptyLayout, ...preset.layout })
  }

  const resetToPreset = () => {
    if (!selectedPreset) return
    setTokens({ ...emptyTokens, ...selectedPreset.tokens })
    setLayout({ ...emptyLayout, ...selectedPreset.layout })
    toast.message('Reset to preset defaults (not saved yet)')
  }

  const reloadPreview = () => {
    setIframeReady(false)
    setIframeKey((k) => k + 1)
  }

  const handleSave = async () => {
    if (!canEdit || !token) return
    setSaving(true)
    try {
      const settings = await updateThemeSettings(token, {
        presetId,
        tokens,
        layout,
      })
      applyPayload(settings)
      toast.success('Website theme saved')
      reloadPreview()
    } catch (err) {
      toast.error(err.message || 'Failed to save theme')
    } finally {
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

  return (
    <div className="space-y-5">
      <PageHeader
        title="Website Theme"
        description="Pick a pack, then tune colors, type, components, and layout — with a live storefront preview."
      />

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">Theme gallery</CardTitle>
          <CardDescription>
            Each pack sets background wash, accent glow, typography, density, and hero/nav style.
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
                  disabled={!canEdit}
                  onClick={() => selectPreset(preset.id)}
                  className={cn(
                    'relative overflow-hidden text-left rounded-xl border p-3 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                    active
                      ? 'border-primary shadow-sm'
                      : 'border-border hover:border-primary/40',
                    !canEdit && 'opacity-70 cursor-not-allowed',
                  )}
                  style={{
                    background: `radial-gradient(ellipse 120% 80% at 50% 0%, ${
                      preset.swatches?.backgroundGlow || preset.swatches?.primary || 'transparent'
                    }55, ${preset.swatches?.background || '#111'} 70%)`,
                  }}
                >
                  {active ? (
                    <span className="absolute right-2 top-2 grid h-5 w-5 place-items-center rounded-full bg-primary text-primary-foreground">
                      <Check className="h-3 w-3" />
                    </span>
                  ) : null}
                  <div className="mb-2 flex gap-1">
                    {[
                      preset.swatches?.background,
                      preset.swatches?.backgroundGlow,
                      preset.swatches?.primary,
                      preset.swatches?.surface,
                    ]
                      .filter(Boolean)
                      .map((c, i) => (
                        <span
                          key={`${preset.id}-sw-${i}`}
                          className="h-5 w-5 rounded-full border border-white/20 shadow-sm"
                          style={{ background: c }}
                        />
                      ))}
                  </div>
                  <div className="pr-6 text-sm font-semibold text-white drop-shadow">{preset.name}</div>
                  <p className="mt-0.5 line-clamp-2 text-[11px] leading-snug text-white/75">{preset.vibe}</p>
                </button>
              )
            })}
          </div>
        </CardContent>
      </Card>

      <Card className="overflow-hidden border-border/60 p-0">
        <CardHeader className="pb-2">
          <CardTitle className="text-base">Theme overview</CardTitle>
          <CardDescription>
            Connected summary of the active pack — four detail boxes update as you fine-tune.
          </CardDescription>
        </CardHeader>
        <CardContent className="pt-0">
          <ThemeOverview
            tokens={tokens}
            layout={layout}
            presetName={selectedPreset?.name}
          />
        </CardContent>
      </Card>

      <div className="grid items-start gap-5 xl:grid-cols-[minmax(320px,400px)_minmax(0,1fr)]">
        <Card className="xl:sticky xl:top-16 xl:max-h-[calc(100vh-5.5rem)] xl:overflow-hidden flex flex-col">
          <CardHeader className="flex shrink-0 flex-row items-start justify-between gap-3 space-y-0 pb-3">
            <div>
              <CardTitle className="text-base">Fine-tune</CardTitle>
              <CardDescription>
                Tabs for each area. Overview + live site update together.
              </CardDescription>
            </div>
            <Button type="button" variant="outline" size="sm" onClick={resetToPreset} disabled={!canEdit}>
              <RotateCcw className="h-3.5 w-3.5 mr-1.5" />
              Reset
            </Button>
          </CardHeader>
          <CardContent className="flex min-h-0 flex-1 flex-col overflow-hidden pt-0">
            <Tabs value={fineTuneTab} onValueChange={setFineTuneTab} className="flex min-h-0 flex-1 flex-col gap-3">
              <TabsList className="grid h-auto w-full shrink-0 grid-cols-2 gap-1 sm:grid-cols-4">
                <TabsTrigger value="colors">Colors</TabsTrigger>
                <TabsTrigger value="typography">Type</TabsTrigger>
                <TabsTrigger value="components">UI</TabsTrigger>
                <TabsTrigger value="layout">Layout</TabsTrigger>
              </TabsList>

              <div className="min-h-0 flex-1 overflow-y-auto pr-1">
                <TabsContent value="colors" className="mt-0 outline-none">
                  <div className="grid gap-2">
                    {COLOR_FIELDS.map((field) => (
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
                </TabsContent>

                <TabsContent value="typography" className="mt-0 outline-none">
                  <div className="grid gap-3">
                    <div className="grid gap-2">
                      <Label>Display font</Label>
                      <Select
                        value={tokens.fontDisplay}
                        disabled={!canEdit}
                        onValueChange={(v) => setTokens((prev) => ({ ...prev, fontDisplay: v }))}
                      >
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
                      <Select
                        value={tokens.fontSans}
                        disabled={!canEdit}
                        onValueChange={(v) => setTokens((prev) => ({ ...prev, fontSans: v }))}
                      >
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
                      <Select
                        value={layout.headingWeight || 'bold'}
                        disabled={!canEdit}
                        onValueChange={(v) => setLayout((prev) => ({ ...prev, headingWeight: v }))}
                      >
                        <SelectTrigger><SelectValue /></SelectTrigger>
                        <SelectContent>
                          {(options.headingWeights || Object.keys(HEADING_WEIGHT_LABELS)).map((v) => (
                            <SelectItem key={v} value={v}>{HEADING_WEIGHT_LABELS[v] || v}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="grid gap-2">
                      <Label>Font scale</Label>
                      <Select
                        value={layout.fontScale}
                        disabled={!canEdit}
                        onValueChange={(v) => setLayout((prev) => ({ ...prev, fontScale: v }))}
                      >
                        <SelectTrigger><SelectValue /></SelectTrigger>
                        <SelectContent>
                          {(options.fontScales || []).map((v) => (
                            <SelectItem key={v} value={v}>{FONT_SCALE_LABELS[v] || v.toUpperCase()}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                </TabsContent>

                <TabsContent value="components" className="mt-0 outline-none">
                  <div className="grid gap-3">
                    <div className="grid gap-2">
                      <Label>Corner roundness</Label>
                      <Select
                        value={
                          RADIUS_OPTIONS.some((o) => o.value === tokens.radius)
                            ? tokens.radius
                            : '0.7rem'
                        }
                        disabled={!canEdit}
                        onValueChange={(v) => setTokens((prev) => ({ ...prev, radius: v }))}
                      >
                        <SelectTrigger><SelectValue /></SelectTrigger>
                        <SelectContent>
                          {RADIUS_OPTIONS.map((o) => (
                            <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="grid gap-2">
                      <Label>Button shape</Label>
                      <Select
                        value={layout.buttonStyle || 'pill'}
                        disabled={!canEdit}
                        onValueChange={(v) => setLayout((prev) => ({ ...prev, buttonStyle: v }))}
                      >
                        <SelectTrigger><SelectValue /></SelectTrigger>
                        <SelectContent>
                          {(options.buttonStyles || Object.keys(BUTTON_STYLE_LABELS)).map((v) => (
                            <SelectItem key={v} value={v}>{BUTTON_STYLE_LABELS[v] || v}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="grid gap-2">
                      <Label>Card style</Label>
                      <Select
                        value={layout.cardStyle || 'elevated'}
                        disabled={!canEdit}
                        onValueChange={(v) => setLayout((prev) => ({ ...prev, cardStyle: v }))}
                      >
                        <SelectTrigger><SelectValue /></SelectTrigger>
                        <SelectContent>
                          {(options.cardStyles || Object.keys(CARD_STYLE_LABELS)).map((v) => (
                            <SelectItem key={v} value={v}>{CARD_STYLE_LABELS[v] || v}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                </TabsContent>

                <TabsContent value="layout" className="mt-0 outline-none">
                  <div className="grid gap-3">
                    <div className="grid gap-2">
                      <Label>Hero layout</Label>
                      <Select
                        value={layout.heroStyle}
                        disabled={!canEdit}
                        onValueChange={(v) => setLayout((prev) => ({ ...prev, heroStyle: v }))}
                      >
                        <SelectTrigger><SelectValue /></SelectTrigger>
                        <SelectContent>
                          {(options.heroStyles || []).map((v) => (
                            <SelectItem key={v} value={v}>{HERO_STYLE_LABELS[v] || v}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="grid gap-2">
                      <Label>Nav style</Label>
                      <Select
                        value={layout.navStyle}
                        disabled={!canEdit}
                        onValueChange={(v) => setLayout((prev) => ({ ...prev, navStyle: v }))}
                      >
                        <SelectTrigger><SelectValue /></SelectTrigger>
                        <SelectContent>
                          {(options.navStyles || []).map((v) => (
                            <SelectItem key={v} value={v}>{NAV_STYLE_LABELS[v] || v}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="grid gap-2">
                      <Label>Spacing density</Label>
                      <Select
                        value={layout.density}
                        disabled={!canEdit}
                        onValueChange={(v) => setLayout((prev) => ({ ...prev, density: v }))}
                      >
                        <SelectTrigger><SelectValue /></SelectTrigger>
                        <SelectContent>
                          {(options.densities || []).map((v) => (
                            <SelectItem key={v} value={v}>{DENSITY_LABELS[v] || v}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                </TabsContent>
              </div>

              <div className="shrink-0 border-t pt-3">
                <Button type="button" className="w-full" onClick={handleSave} disabled={!canEdit || saving}>
                  {saving ? 'Saving…' : 'Save theme'}
                </Button>
              </div>
            </Tabs>
          </CardContent>
        </Card>

        <Card className="overflow-hidden xl:sticky xl:top-16 xl:flex xl:h-[calc(100vh-5.5rem)] xl:flex-col">
          <CardHeader className="flex shrink-0 flex-row items-start justify-between gap-3 space-y-0 pb-3">
            <div>
              <CardTitle className="text-base">Live storefront</CardTitle>
              <CardDescription>
                Desktop-scaled preview — edits apply instantly.
              </CardDescription>
            </div>
            <div className="flex gap-1.5 shrink-0">
              <Button type="button" variant="outline" size="icon" onClick={reloadPreview} title="Reload preview">
                <RefreshCw className="h-4 w-4" />
              </Button>
              <Button type="button" variant="outline" size="icon" asChild title="Open website">
                <a href={WEBSITE_URL} target="_blank" rel="noreferrer">
                  <ExternalLink className="h-4 w-4" />
                </a>
              </Button>
            </div>
          </CardHeader>
          <CardContent className="flex min-h-0 flex-1 flex-col p-0">
            <div className="min-h-[420px] flex-1 border-t">
              <LiveSitePreview
                iframeRef={iframeRef}
                iframeKey={iframeKey}
                src={WEBSITE_URL}
                ready={iframeReady}
                onReady={() => setIframeReady(true)}
              />
            </div>
            <p className="shrink-0 border-t px-4 py-2 text-[11px] text-muted-foreground">
              Preview URL: {WEBSITE_URL}
            </p>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}