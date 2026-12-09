const SECTIONS = {
  showcase: ['hero', 'featuredProducts', 'categories', 'hotDeals', 'offers', 'menuSearch', 'reviews'],
  ordering: ['hero', 'menuSearch', 'categories', 'featuredProducts', 'hotDeals', 'offers', 'reviews'],
  deals: ['hero', 'hotDeals', 'offers', 'categories', 'featuredProducts', 'menuSearch', 'reviews'],
  story: ['hero', 'featuredProducts', 'reviews', 'categories', 'menuSearch', 'offers', 'hotDeals'],
}

function theme(id, name, vibe, colors, radius, layout) {
  const [background, backgroundGlow, primary, primaryGlow, surface, card, foreground, mutedForeground] = colors
  const vibeSettings = {
    obsidian_gold: { fontDisplay: 'Playfair Display', fontSans: 'Manrope', pageWidth: 'compact', pageStyle: 'editorial', productLayout: 'grid', cardLayout: 'split' },
    fresh_market: { fontDisplay: 'Outfit', fontSans: 'DM Sans', pageWidth: 'standard', pageStyle: 'minimal', productLayout: 'grid', cardLayout: 'classic' },
    neon_street: { fontDisplay: 'Space Grotesk', fontSans: 'Inter', pageWidth: 'wide', pageStyle: 'immersive', productLayout: 'compact', cardLayout: 'classic' },
    clean_slate: { fontDisplay: 'Sora', fontSans: 'Source Sans 3', pageWidth: 'full', pageStyle: 'minimal', productLayout: 'list', cardLayout: 'list' },
    terracotta_table: { fontDisplay: 'Playfair Display', fontSans: 'DM Sans', pageWidth: 'compact', pageStyle: 'editorial', productLayout: 'grid', cardLayout: 'split' },
    glossy_aurora: { fontDisplay: 'Sora', fontSans: 'Inter', pageWidth: 'wide', pageStyle: 'immersive', productLayout: 'grid', cardLayout: 'classic' },
    soft_cloud: { fontDisplay: 'Outfit', fontSans: 'Nunito Sans', pageWidth: 'standard', pageStyle: 'minimal', productLayout: 'compact', cardLayout: 'compact' },
    aesthetic_sage: { fontDisplay: 'Playfair Display', fontSans: 'Manrope', pageWidth: 'compact', pageStyle: 'editorial', productLayout: 'list', cardLayout: 'list' },
    retro_diner: { fontDisplay: 'Poppins', fontSans: 'Source Sans 3', pageWidth: 'wide', pageStyle: 'standard', productLayout: 'compact', cardLayout: 'split' },
    royal_fancy: { fontDisplay: 'Playfair Display', fontSans: 'Manrope', pageWidth: 'compact', pageStyle: 'editorial', productLayout: 'grid', cardLayout: 'split' },
    candy_kids: { fontDisplay: 'Poppins', fontSans: 'Nunito Sans', pageWidth: 'wide', pageStyle: 'immersive', productLayout: 'compact', cardLayout: 'classic' },
    desi_heritage: { fontDisplay: 'Playfair Display', fontSans: 'Lato', pageWidth: 'standard', pageStyle: 'editorial', productLayout: 'grid', cardLayout: 'split' },
  }[id] || { fontDisplay: 'Space Grotesk', fontSans: 'Inter', pageWidth: 'standard', pageStyle: 'standard', productLayout: 'grid', cardLayout: 'classic' }
  const { fontDisplay, fontSans, pageWidth, pageStyle, productLayout, cardLayout } = vibeSettings
  return {
    id,
    name,
    vibe,
    tokens: {
      background,
      backgroundGlow,
      primary,
      primaryGlow,
      surface,
      card,
      foreground,
      heading: foreground,
      mutedForeground,
      navbarBackground: surface,
      navbarForeground: foreground,
      navbarMuted: mutedForeground,
      navbarAccent: primary,
      ring: primary,
      radius,
      fontDisplay,
      fontSans,
      logoUrl: '',
    },
    layout: {
      pageWidth,
      pageStyle,
      productLayout,
      cardLayout,
      colorMode: 'solid',
      ...layout,
    },
    swatches: { background, backgroundGlow, primary, surface },
  }
}

export const MODERN_THEMES = [
  theme('obsidian_gold', 'Chef Black', 'Luxury charcoal with restrained gold and warm neutral accents.', [
    '#0b0b0c', '#2a2110', '#a16207', '#ca8a04', '#141416', '#1c1c1f', '#f7f3e8', '#b3ac9c',
  ], '0.35rem', {
    heroStyle: 'cinematic',
    navStyle: 'compact',
    density: 'spacious',
    fontScale: 'lg',
    buttonStyle: 'square',
    cardStyle: 'flat',
    headingWeight: 'medium',
    sectionOrder: SECTIONS.ordering,
  }),
  theme('fresh_market', 'Green Bistro', 'Fresh green dining identity with a clean, confident menu.', [
    '#f7faf7', '#dcfce7', '#15803d', '#16a34a', '#ffffff', '#ffffff', '#10231a', '#4b6356',
  ], '1rem', {
    heroStyle: 'inset',
    navStyle: 'comfortable',
    density: 'comfortable',
    fontScale: 'md',
    buttonStyle: 'pill',
    cardStyle: 'soft',
    headingWeight: 'bold',
    sectionOrder: SECTIONS.ordering,
  }),
  theme('terracotta_table', 'Terracotta Table', 'Warm cream and clay for a premium, handcrafted dining feel.', [
    '#faf6f1', '#f6dfd0', '#b4451f', '#d1602f', '#f3ebe2', '#fffdfa', '#2b1d16', '#6e5a4e',
  ], '1.75rem', {
    heroStyle: 'framed',
    navStyle: 'tall',
    density: 'airy',
    fontScale: 'lg',
    buttonStyle: 'soft',
    cardStyle: 'elevated',
    headingWeight: 'semibold',
    sectionOrder: SECTIONS.showcase,
  }),
  theme('desi_heritage', 'Desi Heritage', 'Deep heritage colors inspired by South Asian kitchens and craft.', [
    '#0f2e2b', '#7a2e12', '#c2410c', '#b91c5c', '#153b37', '#1c4843', '#fff6e0', '#d9c9a3',
  ], '0.7rem', {
    heroStyle: 'framed',
    navStyle: 'comfortable',
    density: 'comfortable',
    fontScale: 'lg',
    buttonStyle: 'rounded',
    cardStyle: 'elevated',
    headingWeight: 'bold',
    sectionOrder: SECTIONS.deals,
  }),
]

export function toServerPresetId(id) {
  const backendPresetIds = new Set([
    'midnight_ember',
    'crimson_lounge',
    'charcoal_amber',
    'ink_rose',
    'neon_spice',
    'obsidian_gold',
    'fresh_market',
    'terracotta_table',
    'desi_heritage',
  ])
  return backendPresetIds.has(id) ? id : 'midnight_ember'
}

export function findModernTheme(tokens) {
  const same = (a, b) => String(a || '').toLowerCase() === String(b || '').toLowerCase()
  return MODERN_THEMES.find(
    (item) =>
      same(tokens?.primary, item.tokens.primary) &&
      same(tokens?.background, item.tokens.background),
  )
}

export function resolveActivePresetId(settings, presets) {
  const requestedId = settings.presetId === 'midnight_ember'
    ? findModernTheme(settings.tokens)?.id || settings.presetId
    : settings.presetId
  return presets.some((preset) => preset.id === requestedId)
    ? requestedId
    : presets[0]?.id || 'midnight_ember'
}

export function withModernThemes(presets) {
  const serverPresets = presets || []
  const modernPresets = MODERN_THEMES.map((modern) => {
    const server = serverPresets.find((preset) => preset.id === modern.id)
    if (!server) return modern
    return {
      ...server,
      ...modern,
      tokens: { ...server.tokens, ...modern.tokens },
      layout: { ...server.layout, ...modern.layout },
    }
  })
  const modernIds = new Set(MODERN_THEMES.map((preset) => preset.id))
  return [...modernPresets, ...serverPresets.filter((preset) => !modernIds.has(preset.id))]
}
