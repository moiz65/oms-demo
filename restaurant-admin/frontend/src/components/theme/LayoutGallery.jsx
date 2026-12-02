import { Check, LayoutTemplate } from 'lucide-react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { cn } from '@/lib/utils'

const LAYOUT_PRESETS = [
  {
    id: 'chef_market',
    tag: 'Restaurant',
    name: 'Chef Market',
    description: 'Premium menu-first layout with a cinematic hero, split deals and elegant product cards.',
    radius: '1.1rem',
    fonts: { display: 'Sora', body: 'DM Sans' },
    layout: {
      heroStyle: 'cinematic',
      navStyle: 'tall',
      density: 'comfortable',
      fontScale: 'lg',
      buttonStyle: 'pill',
      cardStyle: 'soft',
      cardLayout: 'classic',
      hotDealLayout: 'split',
      headingWeight: 'bold',
      pageWidth: 'wide',
      pageStyle: 'editorial',
      productLayout: 'grid',
      colorMode: 'gradient',
      sectionOrder: ['hero', 'hotDeals', 'menuSearch', 'categories', 'featuredProducts', 'offers', 'reviews'],
    },
  },
  {
    id: 'fast_counter',
    tag: 'Fast Casual',
    name: 'Fast Counter',
    description: 'High-speed ordering with compact cards, quick navigation and dense deal visibility.',
    radius: '0.65rem',
    fonts: { display: 'Outfit', body: 'Inter' },
    layout: {
      heroStyle: 'compact',
      navStyle: 'compact',
      density: 'compact',
      fontScale: 'md',
      buttonStyle: 'rounded',
      cardStyle: 'elevated',
      cardLayout: 'compact',
      hotDealLayout: 'compact',
      headingWeight: 'bold',
      pageWidth: 'full',
      pageStyle: 'minimal',
      productLayout: 'compact',
      colorMode: 'solid',
      sectionOrder: ['hero', 'menuSearch', 'categories', 'hotDeals', 'featuredProducts', 'offers', 'reviews'],
    },
  },
  {
    id: 'terrace_editorial',
    tag: 'Editorial',
    name: 'Terrace Editorial',
    description: 'Warm, spacious dining brand with a framed hero and image-led menu storytelling.',
    radius: '0.8rem',
    fonts: { display: 'Playfair Display', body: 'Manrope' },
    layout: {
      heroStyle: 'framed',
      navStyle: 'comfortable',
      density: 'spacious',
      fontScale: 'lg',
      buttonStyle: 'soft',
      cardStyle: 'flat',
      cardLayout: 'minimal',
      hotDealLayout: 'banner',
      headingWeight: 'semibold',
      pageWidth: 'compact',
      pageStyle: 'editorial',
      productLayout: 'list',
      colorMode: 'solid',
      sectionOrder: ['hero', 'featuredProducts', 'categories', 'menuSearch', 'hotDeals', 'offers', 'reviews'],
    },
  },
  {
    id: 'midnight_delivery',
    tag: 'Delivery',
    name: 'Midnight Delivery',
    description: 'Dark, high-impact delivery storefront with bold cards and deal-first merchandising.',
    radius: '1.25rem',
    fonts: { display: 'Space Grotesk', body: 'Inter' },
    layout: {
      heroStyle: 'fullBleed',
      navStyle: 'comfortable',
      density: 'compact',
      fontScale: 'md',
      buttonStyle: 'pill',
      cardStyle: 'glass',
      cardLayout: 'glass',
      hotDealLayout: 'overlay',
      headingWeight: 'black',
      pageWidth: 'wide',
      pageStyle: 'immersive',
      productLayout: 'grid',
      colorMode: 'gradient',
      sectionOrder: ['hero', 'offers', 'hotDeals', 'menuSearch', 'categories', 'featuredProducts', 'reviews'],
    },
  },
  {
    id: 'modern_list',
    tag: 'Menu App',
    name: 'Modern Menu',
    description: 'Clean app-style menu with compact navigation, horizontal rows and clear order actions.',
    radius: '0.75rem',
    fonts: { display: 'Sora', body: 'Source Sans 3' },
    layout: {
      heroStyle: 'inset',
      navStyle: 'minimal',
      density: 'comfortable',
      fontScale: 'md',
      buttonStyle: 'rounded',
      cardStyle: 'outline',
      cardLayout: 'list',
      hotDealLayout: 'split',
      headingWeight: 'semibold',
      pageWidth: 'standard',
      pageStyle: 'minimal',
      productLayout: 'list',
      colorMode: 'solid',
      sectionOrder: ['hero', 'menuSearch', 'categories', 'featuredProducts', 'hotDeals', 'offers', 'reviews'],
    },
  },
]

function isActive(preset, layout, radius, fonts) {
  return (
    preset.radius === radius &&
    preset.fonts.display === fonts.display &&
    preset.fonts.body === fonts.body &&
    Object.entries(preset.layout).every(([key, value]) =>
      Array.isArray(value) ? value.join() === (layout[key] || []).join() : layout[key] === value,
    )
  )
}

const HERO_CLASSES = {
  fullBleed: 'h-14',
  cinematic: 'h-16',
  inset: 'mx-2 h-12 rounded-lg',
  framed: 'mx-3 h-12 rounded-lg ring-2 ring-primary/30 ring-offset-2 ring-offset-background',
  compact: 'mx-2 h-7 rounded-md',
}

const NAV_CLASSES = { tall: 'h-10', comfortable: 'h-6', compact: 'h-5', minimal: 'h-4' }

function Hero({ heroStyle }) {
  return (
    <div
      className={cn(
        'flex flex-col justify-center gap-1 overflow-hidden bg-gradient-to-br from-primary via-primary/80 to-primary/40 px-3',
        HERO_CLASSES[heroStyle],
      )}
    >
      <span className="h-1.5 w-1/2 rounded-full bg-primary-foreground/90" />
      {heroStyle === 'compact' ? null : (
        <>
          <span className="h-1 w-1/3 rounded-full bg-primary-foreground/50" />
          <span className="mt-0.5 h-2 w-8 rounded-full bg-primary-foreground/90" />
        </>
      )}
    </div>
  )
}

function Wireframe({ preset }) {
  const { heroStyle, navStyle, pageStyle, cardLayout, hotDealLayout, sectionOrder } = preset.layout
  const productCount = cardLayout === 'list' ? 2 : cardLayout === 'compact' ? 5 : 4
  const dealCount = hotDealLayout === 'compact' ? 5 : hotDealLayout === 'banner' ? 2 : hotDealLayout === 'overlay' ? 3 : 2
  const sections = {
    hero: <Hero heroStyle={heroStyle} />,
    categories: (
      <div className="flex gap-1">
        {[0, 1, 2, 3, 4].map((i) => (
          <span key={i} className={cn('h-2.5 flex-1 rounded-full', i === 0 ? 'bg-primary' : 'bg-foreground/10')} />
        ))}
      </div>
    ),
    menuSearch: (
      <div className="flex h-3.5 items-center gap-1 rounded-full border border-primary/40 bg-card px-1.5">
        <span className="h-1 w-1 rounded-full border border-primary" />
        <span className="h-1 w-1/2 rounded-full bg-foreground/20" />
      </div>
    ),
    hotDeals: (
      <div className={cn('grid gap-1', hotDealLayout === 'banner' ? 'grid-cols-2' : hotDealLayout === 'compact' ? 'grid-cols-5' : 'grid-cols-3')}>
        {Array.from({ length: dealCount }, (_, i) => (
          <div
            key={i}
            className={cn(
              'h-5 border border-primary/15 bg-gradient-to-br from-primary/25 to-primary/5',
              hotDealLayout === 'overlay' ? 'rounded-xl bg-primary/45' : 'rounded-md',
            )}
          >
            <span className="m-1 block h-1 w-2/3 rounded-full bg-foreground/25" />
          </div>
        ))}
      </div>
    ),
    offers: (
      <div className="grid grid-cols-3 gap-1">
        {[0, 1, 2].map((i) => <span key={i} className="h-3 rounded-md border border-primary/15 bg-primary/10" />)}
      </div>
    ),
    featuredProducts: (
      <div className={cn('grid gap-1', cardLayout === 'list' ? 'grid-cols-1' : cardLayout === 'compact' ? 'grid-cols-5' : 'grid-cols-4')}>
        {Array.from({ length: productCount }, (_, i) => (
          <div
            key={i}
            className={cn(
              'overflow-hidden border border-border/60 bg-card',
              cardLayout === 'list' ? 'flex h-3 items-center gap-1 p-0.5' : 'h-6',
              cardLayout === 'overlay' || cardLayout === 'glass' ? 'rounded-lg border-primary/20 bg-primary/15' : 'rounded-md',
              cardLayout === 'minimal' && 'border-transparent bg-transparent',
            )}
          >
            <span className={cn('block bg-primary/20', cardLayout === 'list' ? 'h-2 w-2 rounded-full' : 'h-3')} />
            <span className="m-0.5 block h-1 w-2/3 rounded-full bg-foreground/25" />
          </div>
        ))}
      </div>
    ),
    reviews: <div className="h-2 w-2/3 rounded-full bg-foreground/15" />,
  }
  const order = [...new Set(sectionOrder), ...Object.keys(sections).filter((id) => !sectionOrder.includes(id))]
  return (
    <div
      className={cn(
        'overflow-hidden rounded-xl border border-border/70 bg-background',
        pageStyle === 'immersive' && 'shadow-lg shadow-primary/10',
        pageStyle === 'editorial' && 'border-primary/15',
      )}
      aria-hidden="true"
    >
      <div
        className={cn(
          'relative h-64 overflow-hidden',
          pageStyle === 'immersive' && 'bg-gradient-to-b from-primary/25 via-background to-background',
        )}
      >
        <div className={cn('relative z-10 flex flex-col bg-card/95 px-2', NAV_CLASSES[navStyle])}>
          <div className="flex flex-1 items-center justify-between">
            <div className="flex items-center gap-1.5">
              {navStyle === 'minimal' ? <span className="h-2 w-2 rounded-sm bg-foreground/30" /> : null}
              <span className="h-3 w-3 rounded-full bg-primary" />
              <span className="h-1.5 w-8 rounded-full bg-foreground/60" />
            </div>
            <div className="flex items-center gap-1">
              {[0, 1, 2].map((i) => <span key={i} className="h-1 w-3 rounded-full bg-foreground/20" />)}
              <span className="h-3 w-5 rounded-full bg-primary" />
            </div>
          </div>
          {navStyle === 'tall' ? (
            <div className="-mx-2 flex h-3 items-center justify-center gap-3 border-t border-border/40">
              {[0, 1, 2, 3].map((i) => <span key={i} className="h-0.5 w-3 rounded-full bg-foreground/20" />)}
            </div>
          ) : null}
        </div>
        <div
          className={cn(
            'space-y-1 px-2 pt-2',
            preset.layout.pageWidth === 'compact' && 'px-3',
          )}
        >
          {order.filter((id) => sections[id]).map((id) => (
            <div key={id} data-layout-section={id}>{sections[id]}</div>
          ))}
        </div>
      </div>
    </div>
  )
}

export function LayoutGallery({ layout, radius, fonts, disabled, onSelect }) {
  return (
    <Card className="relative overflow-hidden border-border/60">
      <div className="pointer-events-none absolute -top-24 right-0 h-48 w-96 rounded-full bg-primary/10 blur-3xl" />
      <CardHeader className="relative flex flex-row items-start gap-3 space-y-0 pb-4">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary">
          <LayoutTemplate className="h-5 w-5" />
        </span>
        <div className="space-y-1">
          <CardTitle className="text-lg tracking-tight">Layout gallery</CardTitle>
          <CardDescription>
            Each structure changes the entire storefront vibe. Your colors, fonts and logo stay the same.
          </CardDescription>
        </div>
      </CardHeader>
      <CardContent className="relative">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-5">
          {LAYOUT_PRESETS.map((preset) => {
            const active = isActive(preset, layout, radius, fonts)
            return (
              <button
                key={preset.id}
                type="button"
                disabled={disabled}
                aria-pressed={active}
                onClick={() => onSelect(preset)}
                className={cn(
                  'group flex flex-col rounded-2xl border bg-card p-2 text-left transition-all duration-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-60',
                  active
                    ? 'border-primary shadow-lg shadow-primary/20 ring-2 ring-primary/30'
                    : 'border-border/70 enabled:hover:-translate-y-1 enabled:hover:border-primary/50 enabled:hover:shadow-xl',
                )}
              >
                <Wireframe preset={preset} />
                <div className="flex w-full flex-1 flex-col px-1.5 pb-1 pt-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-semibold tracking-tight">{preset.name}</span>
                    <span className="rounded-full bg-muted px-2 py-0.5 text-[10px] font-medium text-muted-foreground">
                      {preset.tag}
                    </span>
                  </div>
                  <p className="mb-3 mt-1 text-[11px] leading-snug text-muted-foreground">{preset.description}</p>
                  <div className="mb-3 flex flex-wrap gap-1">
                    {[preset.layout.pageStyle, preset.layout.productLayout, preset.layout.navStyle].map((detail, index) => (
                      <span
                        key={`${index}-${detail}`}
                        className="rounded-full border border-border/60 bg-background/70 px-2 py-0.5 text-[9px] capitalize text-muted-foreground"
                      >
                        {detail.replace(/([A-Z])/g, ' $1')}
                      </span>
                    ))}
                  </div>
                  <span
                    className={cn(
                      'mt-auto flex h-8 w-full items-center justify-center gap-1.5 rounded-lg text-xs font-semibold transition-colors',
                      active
                        ? 'bg-primary text-primary-foreground'
                        : 'bg-muted text-foreground group-enabled:group-hover:bg-primary group-enabled:group-hover:text-primary-foreground',
                    )}
                  >
                    {active ? (
                      <>
                        <Check className="h-3.5 w-3.5" /> Active
                      </>
                    ) : (
                      'Apply layout'
                    )}
                  </span>
                </div>
              </button>
            )
          })}
        </div>
      </CardContent>
    </Card>
  )
}