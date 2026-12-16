import { useEffect, useMemo, useState } from 'react'
import { toast } from 'sonner'
import {
  ChevronDown,
  ChevronUp,
  GripVertical,
  Loader2,
  Plus,
  Save,
  Upload,
  PanelRight,
} from 'lucide-react'
import { PageHeader } from '@/components/shared/PageHeader'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import { Textarea } from '@/components/ui/textarea'
import { useAppSelector } from '@/store/hooks'
import { selectAuth } from '@/store/selectors'
import {
  fetchAbandonedCartEmailTemplate,
  updateAbandonedCartEmailTemplate,
  fetchOrderUpdateEmailTemplate,
  updateOrderUpdateEmailTemplate,
  fetchTrackingSettings,
  resolveMediaUrl,
  uploadCatalogImage,
} from '@/lib/api'
import { usePermission } from '@/hooks/usePermission'

/* ------------------------------------------------------------------ */
/* Block catalogue                                                     */
/* ------------------------------------------------------------------ */

const BLOCK_LABELS = {
  brandHeader: 'Brand header (logo + tagline)',
  banner: 'Hero banner',
  urgency: 'Urgency banner',
  heading: 'Headline',
  text: 'Message',
  items: 'Cart items',
  offers: 'Offer card',
  locations: 'Nearby locations',
  appPromo: 'Mobile app promo',
  button: 'Primary CTA button',
  trackingButton: 'Track your order button',
  websiteButton: 'Visit website button',
  footer: 'Footer',
}

const NEW_BLOCKS = [
  { type: 'brandHeader', label: 'Brand header / logo', value: { tagline: 'Fresh · Fast · Every day', logoUrl: '' } },
  { type: 'banner', label: 'Hero banner', value: { imageUrl: '', overlayText: '' } },
  { type: 'heading', label: 'Headline', value: { text: 'Still hungry, {{firstName}}?' } },
  { type: 'text', label: 'Message', value: { text: 'Your favorites are waiting. Complete your order in one tap.' } },
  { type: 'items', label: 'Cart items', value: { title: 'Your cart', showImages: true, showSubtotal: true } },
  { type: 'offers', label: 'Offer card', value: { title: 'A little treat', couponText: 'Use {{couponCode}} for {{discountPercent}}% off your order', deliveryText: 'Free delivery — offer ends {{expiresAt}}' } },
  { type: 'urgency', label: 'Urgency banner', value: { text: '⏰ Your cart expires in 24 hours — order now!' } },
  { type: 'locations', label: 'Nearby locations', value: { title: 'Pick up at a nearby branch' } },
  { type: 'appPromo', label: 'App promo', value: { text: 'Order faster in the app.', appStoreUrl: '', playStoreUrl: '' } },
  { type: 'button', label: 'Primary CTA', value: { text: 'Resume my order', url: '' } },
  { type: 'websiteButton', label: 'Visit website', value: { text: 'Visit our website', url: '', variant: 'secondary' } },
  { type: 'footer', label: 'Footer', value: { text: 'Restaurant Name · 123 Main St · Open 11am–11pm' } },
]

const DEFAULT_TEMPLATE_BLOCKS = [
  { id: 'brandHeader-1', type: 'brandHeader', enabled: true, tagline: 'Fresh · Fast · Every day', logoUrl: '' },
  { id: 'banner-1', type: 'banner', enabled: false, imageUrl: '', overlayText: '' },
  { id: 'urgency-1', type: 'urgency', enabled: true, text: '⏰ Your cart expires in 24 hours — order now!' },
  { id: 'heading-1', type: 'heading', enabled: true, text: 'Still hungry, {{firstName}}?' },
  { id: 'text-1', type: 'text', enabled: true, text: 'Hi {{customerName}}, your favorites are waiting. Complete your order in one tap.' },
  { id: 'items-1', type: 'items', enabled: true, title: 'Your cart', showImages: true, showSubtotal: true },
  { id: 'offers-1', type: 'offers', enabled: true, title: 'A little treat', couponText: 'Use {{couponCode}} for {{discountPercent}}% off your order', deliveryText: 'Free delivery — offer ends {{expiresAt}}' },
  { id: 'locations-1', type: 'locations', enabled: false, title: 'Pick up at a nearby branch' },
  { id: 'appPromo-1', type: 'appPromo', enabled: false, text: 'Order faster in the app.', appStoreUrl: '', playStoreUrl: '' },
  { id: 'button-1', type: 'button', enabled: true, text: 'Resume my order', url: '' },
  { id: 'websiteButton-1', type: 'websiteButton', enabled: false, text: 'Browse the full menu', url: '', variant: 'secondary' },
  { id: 'footer-1', type: 'footer', enabled: true, text: 'Restaurant Name · 123 Main St · Open 11am–11pm' },
]

const DEFAULT_ORDER_UPDATE_BLOCKS = [
  { id: 'brandHeader-1', type: 'brandHeader', enabled: true, tagline: 'Fresh · Fast · Every day', logoUrl: '' },
  { id: 'banner-1', type: 'banner', enabled: false, imageUrl: '', overlayText: '' },
  { id: 'urgency-1', type: 'urgency', enabled: false, text: 'Your order status has changed.' },
  { id: 'heading-1', type: 'heading', enabled: true, text: 'Order update: {{orderStatus}}' },
  { id: 'text-1', type: 'text', enabled: true, text: 'Hi {{customerName}}, your order #{{orderId}} is now {{orderStatus}}.{{rejectionReason}}' },
  { id: 'items-1', type: 'items', enabled: true, title: 'Your order', showImages: false, showSubtotal: true },
  { id: 'offers-1', type: 'offers', enabled: false, title: 'A little treat', couponText: 'Use {{couponCode}} for {{discountPercent}}% off your order', deliveryText: 'Free delivery — offer ends {{expiresAt}}' },
  { id: 'locations-1', type: 'locations', enabled: false, title: 'Your branch' },
  { id: 'appPromo-1', type: 'appPromo', enabled: false, text: 'Order faster in our app.', appStoreUrl: '', playStoreUrl: '' },
  { id: 'button-1', type: 'button', enabled: false, text: 'View our menu', url: '' },
  { id: 'trackingButton-1', type: 'trackingButton', enabled: false, text: 'Track your order', url: '' },
  { id: 'websiteButton-1', type: 'websiteButton', enabled: false, text: 'Visit our website', url: '', variant: 'secondary' },
  { id: 'footer-1', type: 'footer', enabled: true, text: 'Thank you for choosing {{restaurantName}}!' },
]

const SAMPLE_CART_ITEMS = [
  { name: 'Margherita Pizza', qty: 1, price: 12.99, image: '/samples/pizza.jpg' },
  { name: 'Lemonade', qty: 2, price: 3.49, image: '/samples/lemonade.jpg' },
  { name: 'Garlic Bread', qty: 1, price: 4.99, image: '/samples/bread.jpg' },
]

const SAMPLE_BRANCHES = [
  { name: 'Downtown', address: '123 Main St', hours: '11am–11pm', open: true },
  { name: 'Riverside', address: '45 River Rd', hours: '12pm–10pm', open: false },
]

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */

function replacePreviewTokens(text, brandName) {
  return String(text || '')
    .replaceAll('{{firstName}}', 'Alex')
    .replaceAll('{{customerName}}', 'Alex Morgan')
    .replaceAll('{{couponCode}}', 'CART20')
    .replaceAll('{{discountPercent}}', '20')
    .replaceAll('{{expiresAt}}', 'November 10, 2026')
    .replaceAll('{{cartExpiresAt}}', 'tonight at 11pm')
    .replaceAll('{{restaurantName}}', brandName)
    .replaceAll('{{brandName}}', brandName)
    .replaceAll('{{orderId}}', 'ORD-1042')
    .replaceAll('{{orderStatus}}', 'preparing')
    .replaceAll('{{orderTotal}}', 'PKR 2,450.00')
    .replaceAll('{{orderDate}}', 'November 4, 2026')
    .replaceAll('{{branchName}}', 'Downtown')
    .replaceAll('{{rejectionReason}}', ' Please contact us if you need help.')
}

function isPublicHttpsUrl(value) {
  try {
    return new URL(value).protocol === 'https:'
  } catch {
    return false
  }
}

function uploadedImagePath(value) {
  const raw = String(value || '').trim()
  const normalizePath = (pathname) => {
    const match = pathname.match(/(?:^|\/)uploads\/([^/]+)$/i)
    if (!match || !/^[\w-]+\.(?:jpe?g|png|webp|gif)$/i.test(match[1])) return ''
    return `/uploads/${match[1]}`
  }
  const relativePath = normalizePath(raw)
  if (relativePath) return relativePath
  try {
    return normalizePath(new URL(raw).pathname)
  } catch {
    return ''
  }
}

/* ------------------------------------------------------------------ */
/* Preview renderer                                                    */
/* ------------------------------------------------------------------ */

function EmailPreview({ subject, blocks, templateType, brandName }) {
  const isOrderUpdate = templateType === 'order-update'
  const previewText = (text) => replacePreviewTokens(text, brandName)
  return (
    <div className="overflow-hidden rounded-xl border bg-white text-slate-800 shadow-sm">
      <div className="flex items-center justify-between border-b bg-slate-50 px-4 py-2.5 text-xs">
        <span className="truncate">
          <strong className="text-slate-700">Subject:</strong>{' '}
          <span className="text-slate-600">{previewText(subject) || '—'}</span>
        </span>
        <span className="ml-3 shrink-0 rounded bg-slate-200 px-2 py-0.5 text-[10px] font-medium text-slate-600">
          Mobile preview
        </span>
      </div>

      <div className="space-y-5 p-6">
        {blocks
          .filter((b) => b.enabled)
          .map((block) => {
            if (block.type === 'brandHeader') {
              return (
                <div key={block.id} className="border-b pb-4 text-center">
                  {block.logoUrl ? (
                    <img src={resolveMediaUrl(block.logoUrl)} alt="Brand logo" className="mx-auto h-14 w-auto" />
                  ) : (
                    <div className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-orange-600 font-bold text-white">S</div>
                  )}
                  <p className="mt-2 text-xs font-medium uppercase tracking-widest text-slate-500">
                    {previewText(block.tagline) || 'Fresh · Fast · Every day'}
                  </p>
                </div>
              )
            }
            if (block.type === 'banner') {
              return block.imageUrl ? (
                <div key={block.id} className="relative">
                  <img src={resolveMediaUrl(block.imageUrl)} alt="Email banner" className="block h-auto max-h-56 w-full rounded object-cover" />
                  {block.overlayText ? (
                    <div className="absolute inset-x-0 bottom-0 rounded-b bg-black/45 px-4 py-2 text-center text-sm font-semibold text-white">
                      {previewText(block.overlayText)}
                    </div>
                  ) : null}
                </div>
              ) : (
                <div key={block.id} className="flex h-32 items-center justify-center rounded border border-dashed bg-slate-50 text-sm text-slate-400">
                  Banner preview — upload an image
                </div>
              )
            }
            if (block.type === 'urgency') {
              return (
                <div key={block.id} className="rounded-md border border-red-200 bg-red-50 px-4 py-2 text-center text-sm font-medium text-red-700">
                  {previewText(block.text)}
                </div>
              )
            }
            if (block.type === 'heading') {
              return <h2 key={block.id} className="text-2xl font-bold">{previewText(block.text)}</h2>
            }
            if (block.type === 'text') {
              return <p key={block.id} className="whitespace-pre-wrap leading-6">{previewText(block.text)}</p>
            }
            if (block.type === 'items') {
              const subtotal = SAMPLE_CART_ITEMS.reduce((s, i) => s + i.qty * i.price, 0)
              return (
                <div key={block.id} className="rounded-lg border border-slate-200 p-4">
                  <h3 className="mb-3 font-semibold text-slate-900">
                    {previewText(block.title) || (isOrderUpdate ? 'Your order' : 'Your cart')}
                  </h3>
                  <ul className="divide-y">
                    {SAMPLE_CART_ITEMS.map((item) => (
                      <li key={item.name} className="flex items-center gap-3 py-2">
                        {block.showImages && (
                          <img src={resolveMediaUrl(item.image)} alt={item.name} className="h-12 w-12 rounded object-cover" />
                        )}
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-medium text-slate-800">{item.name}</p>
                          <p className="text-xs text-slate-500">Qty {item.qty}</p>
                        </div>
                        <span className="text-sm font-semibold text-slate-700">
                          ${(item.qty * item.price).toFixed(2)}
                        </span>
                      </li>
                    ))}
                  </ul>
                  {block.showSubtotal && (
                    <div className="mt-3 flex justify-between border-t pt-3 text-sm font-semibold">
                      <span>{isOrderUpdate ? 'Order total' : 'Subtotal'}</span>
                      <span>${subtotal.toFixed(2)}</span>
                    </div>
                  )}
                </div>
              )
            }
            if (block.type === 'offers') {
              return (
                <div key={block.id} className="space-y-2 rounded-lg border border-orange-200 bg-orange-50 p-4">
                  <h3 className="font-semibold">{previewText(block.title)}</h3>
                  <p className="text-sm">{previewText(block.couponText)}</p>
                  <p className="text-sm">{previewText(block.deliveryText)}</p>
                </div>
              )
            }
            if (block.type === 'locations') {
              return (
                <div key={block.id} className="rounded-lg bg-slate-50 p-4">
                  <h3 className="mb-2 font-semibold text-slate-900">
                    {previewText(block.title) || 'Nearby branches'}
                  </h3>
                  <ul className="space-y-2">
                    {SAMPLE_BRANCHES.map((branch) => (
                      <li key={branch.name} className="flex items-start gap-3 text-sm">
                        <span className={`mt-1 h-2 w-2 rounded-full ${branch.open ? 'bg-green-500' : 'bg-slate-400'}`} />
                        <div>
                          <p className="font-medium text-slate-800">{branch.name}</p>
                          <p className="text-xs text-slate-500">{branch.address} · {branch.hours}</p>
                        </div>
                      </li>
                    ))}
                  </ul>
                </div>
              )
            }
            if (block.type === 'appPromo') {
              return (
                <div key={block.id} className="rounded-lg border border-slate-200 p-4 text-center">
                  <p className="text-sm text-slate-700">{previewText(block.text)}</p>
                  <div className="mt-3 flex justify-center gap-2">
                    {block.appStoreUrl ? (
                      <img src={resolveMediaUrl(block.appStoreUrl)} alt="App Store" className="h-9" />
                    ) : (
                      <span className="rounded bg-black px-3 py-2 text-xs text-white">App Store</span>
                    )}
                    {block.playStoreUrl ? (
                      <img src={resolveMediaUrl(block.playStoreUrl)} alt="Google Play" className="h-9" />
                    ) : (
                      <span className="rounded bg-black px-3 py-2 text-xs text-white">Google Play</span>
                    )}
                  </div>
                </div>
              )
            }
            if (block.type === 'trackingButton') {
              return (
                <div key={block.id} className="text-center">
                  <span className="inline-block rounded-md px-6 py-3 font-semibold text-white" style={{ backgroundColor: 'var(--brand-primary, #ea580c)' }}>
                    {previewText(block.text) || 'Track your order'}
                  </span>
                  {block.url ? <p className="mt-1 break-all text-[11px] text-slate-400">{block.url.replace(/\/$/, '')}/track/ORD-1042</p> : null}
                </div>
              )
            }
            if (block.type === 'button') {
              return (
                <div key={block.id} className="text-center">
                  <span className="inline-block rounded-md px-6 py-3 font-semibold text-white" style={{ backgroundColor: 'var(--brand-primary, #ea580c)' }}>
                    {previewText(block.text) || 'Resume my order'}
                  </span>
                  {block.url ? <p className="mt-1 break-all text-[11px] text-slate-400">{block.url}</p> : null}
                </div>
              )
            }
            if (block.type === 'websiteButton') {
              const variant = block.variant || 'secondary'
              let className = 'inline-block rounded-md px-6 py-3 font-semibold no-underline'
              let style = {}
              if (variant === 'primary') {
                className += ' text-white'
                style = { backgroundColor: 'var(--brand-primary, #ea580c)' }
              } else if (variant === 'link') {
                className += ' text-orange-600 underline'
              } else {
                className += ' text-orange-600'
                style = { border: '2px solid var(--brand-primary, #ea580c)' }
              }
              return (
                <div key={block.id} className="text-center">
                  {isPublicHttpsUrl(block.url || '') ? (
                    <a className={className} style={style} href={block.url} target="_blank" rel="noreferrer">
                      {block.text || 'Visit our website'}
                    </a>
                  ) : (
                    <span className={className} style={style}>
                      {block.text || 'Visit our website'}
                    </span>
                  )}
                  {block.url ? <p className="mt-1 break-all text-[11px] text-slate-400">{block.url}</p> : null}
                </div>
              )
            }
            if (block.type === 'footer') {
              return <p key={block.id} className="border-t pt-4 text-sm text-slate-500">{previewText(block.text)}</p>
            }
            return null
          })}
      </div>
      <div className="border-t bg-slate-50 px-5 py-3 text-center text-[11px] text-slate-400">
        {isOrderUpdate
          ? 'You’re receiving this because your order status was updated.'
          : 'You’re receiving this because you left items in your cart.'}
      </div>
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Block editor card (collapsible)                                     */
/* ------------------------------------------------------------------ */

function BlockCard({
  block,
  index,
  total,
  canEdit,
  isDragged,
  onDragStart,
  onDragEnd,
  onDragOver,
  onDrop,
  onMoveUp,
  onMoveDown,
  onToggleEnabled,
  updateBlock,
  uploadingId,
  onBannerUpload,
  onLogoUpload,
}) {
  const [open, setOpen] = useState(true)

  return (
    <Card
      draggable={canEdit}
      onDragStart={onDragStart}
      onDragOver={onDragOver}
      onDrop={onDrop}
      onDragEnd={onDragEnd}
      className={`transition ${isDragged ? 'opacity-50' : ''}`}
    >
      <CardHeader className="flex flex-row items-center gap-2 space-y-0 py-2.5">
        <GripVertical className="h-5 w-5 shrink-0 cursor-grab text-muted-foreground" />

        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          className="flex min-w-0 flex-1 items-center gap-2 text-left"
        >
          {open ? (
            <ChevronDown className="h-4 w-4 shrink-0 text-muted-foreground" />
          ) : (
            <ChevronUp className="h-4 w-4 shrink-0 text-muted-foreground" />
          )}
          <CardTitle className="truncate text-sm">{BLOCK_LABELS[block.type]}</CardTitle>
          {!block.enabled ? (
            <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium uppercase text-slate-500">
              off
            </span>
          ) : null}
        </button>

        <div className="flex items-center gap-0.5">
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label="Move block up"
            disabled={!canEdit || index === 0}
            onClick={onMoveUp}
          >
            <ChevronUp className="h-4 w-4" />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label="Move block down"
            disabled={!canEdit || index === total - 1}
            onClick={onMoveDown}
          >
            <ChevronDown className="h-4 w-4" />
          </Button>
          <Switch
            checked={block.enabled}
            onCheckedChange={onToggleEnabled}
            disabled={!canEdit}
            aria-label={`Show ${BLOCK_LABELS[block.type]}`}
          />
        </div>
      </CardHeader>

      {open ? (
        <CardContent className="grid gap-3 pt-0">
          {renderBlockFields({ block, canEdit, updateBlock, uploadingId, onBannerUpload, onLogoUpload })}
        </CardContent>
      ) : null}
    </Card>
  )
}

/* Renders the per-block fields — kept separate so BlockCard stays readable. */
function renderBlockFields({ block, canEdit, updateBlock, uploadingId, onBannerUpload, onLogoUpload }) {
  if (block.type === 'brandHeader') {
    return (
      <>
        <div className="grid gap-2">
          <Label>Tagline</Label>
          <Input
            value={block.tagline || ''}
            onChange={(e) => updateBlock(block.id, { tagline: e.target.value })}
            disabled={!canEdit}
            placeholder="Fresh · Fast · Every day"
          />
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <Label htmlFor={`logo-${block.id}`} className="cursor-pointer">
            <span className="inline-flex items-center gap-2 rounded-md border px-3 py-2 text-sm hover:bg-muted">
              {uploadingId === block.id ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Upload className="h-4 w-4" />
              )}
              Upload logo
            </span>
          </Label>
          <Input
            id={`logo-${block.id}`}
            type="file"
            accept="image/*"
            className="hidden"
            disabled={!canEdit || uploadingId === block.id}
            onChange={onLogoUpload}
          />
          {block.logoUrl ? (
            <img
              src={resolveMediaUrl(block.logoUrl)}
              alt="Email logo preview"
              className="h-12 max-w-40 rounded border bg-white p-1 object-contain"
            />
          ) : null}
        </div>
        <div className="grid gap-2">
          <Label>Logo URL</Label>
          <Input
            value={block.logoUrl || ''}
            onChange={(e) => updateBlock(block.id, { logoUrl: e.target.value })}
            disabled={!canEdit}
            placeholder="https://cdn.example.com/logo.png"
          />
          <p className="text-xs text-muted-foreground">
            Uploaded images are embedded in customer emails. You can also paste a public image URL.
          </p>
        </div>
      </>
    )
  }

  if (block.type === 'banner') {
    return (
      <>
        <div className="flex flex-wrap items-center gap-3">
          <Label htmlFor={`banner-${block.id}`} className="cursor-pointer">
            <span className="inline-flex items-center gap-2 rounded-md border px-3 py-2 text-sm hover:bg-muted">
              {uploadingId === block.id ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Upload className="h-4 w-4" />
              )}
              Upload banner
            </span>
          </Label>
          <Input
            id={`banner-${block.id}`}
            type="file"
            accept="image/*"
            className="hidden"
            disabled={!canEdit || uploadingId === block.id}
            onChange={onBannerUpload}
          />
          {block.imageUrl ? (
            <span className="text-xs text-muted-foreground">Banner image is set</span>
          ) : null}
        </div>
        <div className="grid gap-2">
          <Label htmlFor={`banner-url-${block.id}`}>Or paste an image URL</Label>
          <Input
            id={`banner-url-${block.id}`}
            value={block.imageUrl || ''}
            onChange={(e) => updateBlock(block.id, { imageUrl: e.target.value })}
            disabled={!canEdit}
            placeholder="https://..."
          />
          <p className="text-xs text-muted-foreground">
            Uploaded images are embedded in customer emails. You can also paste a public image URL.
          </p>
        </div>
        <div className="grid gap-2">
          <Label>Overlay text (optional)</Label>
          <Input
            value={block.overlayText || ''}
            onChange={(e) => updateBlock(block.id, { overlayText: e.target.value })}
            disabled={!canEdit}
            placeholder="Don’t let it go cold 🍕"
          />
        </div>
      </>
    )
  }

  if (block.type === 'urgency') {
    return (
      <div className="grid gap-2">
        <Label>Urgency text</Label>
        <Input
          value={block.text || ''}
          onChange={(e) => updateBlock(block.id, { text: e.target.value })}
          disabled={!canEdit}
        />
        <p className="text-xs text-muted-foreground">
          Supports {'{{cartExpiresAt}}'} and {'{{firstName}}'} tokens.
        </p>
      </div>
    )
  }

  if (['heading', 'text', 'footer'].includes(block.type)) {
    return (
      <div className="grid gap-2">
        <Label>
          {block.type === 'heading' ? 'Heading text' : block.type === 'footer' ? 'Footer text' : 'Message'}
        </Label>
        {block.type === 'heading' ? (
          <Input
            value={block.text || ''}
            onChange={(e) => updateBlock(block.id, { text: e.target.value })}
            disabled={!canEdit}
          />
        ) : (
          <Textarea
            rows={block.type === 'footer' ? 3 : 4}
            value={block.text || ''}
            onChange={(e) => updateBlock(block.id, { text: e.target.value })}
            disabled={!canEdit}
          />
        )}
      </div>
    )
  }

  if (block.type === 'items') {
    return (
      <>
        <div className="grid gap-2">
          <Label>Section heading</Label>
          <Input
            value={block.title || ''}
            onChange={(e) => updateBlock(block.id, { title: e.target.value })}
            disabled={!canEdit}
          />
        </div>
        <div className="flex items-center justify-between rounded border p-3">
          <Label htmlFor={`show-img-${block.id}`}>Show food thumbnails</Label>
          <Switch
            id={`show-img-${block.id}`}
            checked={!!block.showImages}
            onCheckedChange={(v) => updateBlock(block.id, { showImages: v })}
            disabled={!canEdit}
          />
        </div>
        <div className="flex items-center justify-between rounded border p-3">
          <Label htmlFor={`show-sub-${block.id}`}>Show subtotal</Label>
          <Switch
            id={`show-sub-${block.id}`}
            checked={!!block.showSubtotal}
            onCheckedChange={(v) => updateBlock(block.id, { showSubtotal: v })}
            disabled={!canEdit}
          />
        </div>
      </>
    )
  }

  if (block.type === 'offers') {
    return (
      <>
        <div className="grid gap-2">
          <Label>Section heading</Label>
          <Input
            value={block.title || ''}
            onChange={(e) => updateBlock(block.id, { title: e.target.value })}
            disabled={!canEdit}
          />
        </div>
        <div className="grid gap-2">
          <Label>Coupon offer</Label>
          <Textarea
            rows={2}
            value={block.couponText || ''}
            onChange={(e) => updateBlock(block.id, { couponText: e.target.value })}
            disabled={!canEdit}
          />
        </div>
        <div className="grid gap-2">
          <Label>Free-delivery offer</Label>
          <Textarea
            rows={2}
            value={block.deliveryText || ''}
            onChange={(e) => updateBlock(block.id, { deliveryText: e.target.value })}
            disabled={!canEdit}
          />
        </div>
      </>
    )
  }

  if (block.type === 'locations') {
    return (
      <div className="grid gap-2">
        <Label>Section heading</Label>
        <Input
          value={block.title || ''}
          onChange={(e) => updateBlock(block.id, { title: e.target.value })}
          disabled={!canEdit}
        />
        <p className="text-xs text-muted-foreground">
          Real branch data is injected server-side from the customer’s nearest locations.
        </p>
      </div>
    )
  }

  if (block.type === 'appPromo') {
    return (
      <>
        <div className="grid gap-2">
          <Label>Promo text</Label>
          <Textarea
            rows={2}
            value={block.text || ''}
            onChange={(e) => updateBlock(block.id, { text: e.target.value })}
            disabled={!canEdit}
          />
        </div>
        <div className="grid gap-2">
          <Label>App Store badge URL (public HTTPS)</Label>
          <Input
            value={block.appStoreUrl || ''}
            onChange={(e) => updateBlock(block.id, { appStoreUrl: e.target.value })}
            disabled={!canEdit}
            placeholder="https://..."
            aria-invalid={Boolean(block.appStoreUrl && !isPublicHttpsUrl(block.appStoreUrl.trim()))}
          />
        </div>
        <div className="grid gap-2">
          <Label>Google Play badge URL (public HTTPS)</Label>
          <Input
            value={block.playStoreUrl || ''}
            onChange={(e) => updateBlock(block.id, { playStoreUrl: e.target.value })}
            disabled={!canEdit}
            placeholder="https://..."
            aria-invalid={Boolean(block.playStoreUrl && !isPublicHttpsUrl(block.playStoreUrl.trim()))}
          />
        </div>
      </>
    )
  }

  if (block.type === 'trackingButton') {
    return (
      <>
        <div className="grid gap-2">
          <Label>Button text</Label>
          <Input
            value={block.text || ''}
            onChange={(e) => updateBlock(block.id, { text: e.target.value })}
            disabled={!canEdit}
          />
        </div>
        <div className="grid gap-2">
          <Label>Customer website origin (HTTPS)</Label>
          <Input
            value={block.url || ''}
            onChange={(e) => updateBlock(block.id, { url: e.target.value })}
            disabled={!canEdit}
            placeholder="https://your-restaurant.com"
          />
          <p className="text-xs text-muted-foreground">Each email automatically links to that order's tracking page. Enter the website origin without a path.</p>
        </div>
      </>
    )
  }

  if (block.type === 'button') {
    return (
      <>
        <div className="grid gap-2">
          <Label>Button text</Label>
          <Input
            value={block.text || ''}
            onChange={(e) => updateBlock(block.id, { text: e.target.value })}
            disabled={!canEdit}
          />
        </div>
        <div className="grid gap-2">
          <Label>Button destination (HTTPS URL)</Label>
          <Input
            value={block.url || ''}
            onChange={(e) => updateBlock(block.id, { url: e.target.value })}
            disabled={!canEdit}
            placeholder="https://your-restaurant.com/cart"
          />
        </div>
      </>
    )
  }

  if (block.type === 'websiteButton') {
    return (
      <>
        <div className="grid gap-2">
          <Label>Button text</Label>
          <Input
            value={block.text || ''}
            onChange={(e) => updateBlock(block.id, { text: e.target.value })}
            disabled={!canEdit}
            placeholder="Visit our website"
          />
        </div>
        <div className="grid gap-2">
          <Label>Website URL (HTTPS)</Label>
          <Input
            value={block.url || ''}
            onChange={(e) => updateBlock(block.id, { url: e.target.value })}
            disabled={!canEdit}
            placeholder="https://www.your-restaurant.com"
          />
        </div>
        <div className="grid gap-2">
          <Label htmlFor={`variant-${block.id}`}>Button style</Label>
          <select
            id={`variant-${block.id}`}
            value={block.variant || 'secondary'}
            onChange={(e) => updateBlock(block.id, { variant: e.target.value })}
            disabled={!canEdit}
            className="h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50"
          >
            <option value="primary">Primary (filled)</option>
            <option value="secondary">Secondary (outlined)</option>
            <option value="link">Text link</option>
          </select>
        </div>
      </>
    )
  }

  return null
}

/* ------------------------------------------------------------------ */
/* Page                                                                */
/* ------------------------------------------------------------------ */

export default function AbandonedCartEmailTemplatePage({ templateType = 'abandoned-cart' }) {
  const isOrderUpdate = templateType === 'order-update'
  const maxBlocks = isOrderUpdate ? 13 : 12
  const defaultSubject = isOrderUpdate
    ? 'Order #{{orderId}} update: {{orderStatus}}'
    : 'You left something delicious behind, {{firstName}}'
  const { token } = useAppSelector(selectAuth)
  const { canManage } = usePermission()
  const canEdit = canManage('settings')
  const [subject, setSubject] = useState('')
  const [blocks, setBlocks] = useState([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [uploadingId, setUploadingId] = useState(null)
  const [draggedId, setDraggedId] = useState(null)
  const [brandName, setBrandName] = useState('')

  useEffect(() => {
    let cancelled = false
    fetchTrackingSettings(token)
      .then((settings) => {
        if (!cancelled) setBrandName(settings?.restaurantName || '')
      })
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [token])

  useEffect(() => {
    let cancelled = false
    ;(async () => {
      try {
        const fetchTemplate = isOrderUpdate
          ? fetchOrderUpdateEmailTemplate
          : fetchAbandonedCartEmailTemplate
        const template = await fetchTemplate(token)
        if (!cancelled) {
          setSubject(template.subject || defaultSubject)
          setBlocks(
            template.blocks?.length
              ? template.blocks
              : isOrderUpdate
                ? DEFAULT_ORDER_UPDATE_BLOCKS
                : DEFAULT_TEMPLATE_BLOCKS,
          )
        }
      } catch (err) {
        if (!cancelled) toast.error(err.message || 'Failed to load email template')
      } finally {
        if (!cancelled) setLoading(false)
      }
    })()
    return () => {
      cancelled = true
    }
  }, [token, isOrderUpdate, defaultSubject])

  const enabledCount = useMemo(() => blocks.filter((b) => b.enabled).length, [blocks])

  const updateBlock = (id, changes) => {
    setBlocks((current) => current.map((b) => (b.id === id ? { ...b, ...changes } : b)))
  }

  const moveBlock = (sourceId, targetId) => {
    setBlocks((current) => {
      const sourceIndex = current.findIndex((b) => b.id === sourceId)
      const targetIndex = current.findIndex((b) => b.id === targetId)
      if (sourceIndex < 0 || targetIndex < 0 || sourceIndex === targetIndex) return current
      const next = [...current]
      const [moved] = next.splice(sourceIndex, 1)
      next.splice(sourceIndex < targetIndex ? targetIndex - 1 : targetIndex, 0, moved)
      return next
    })
  }

  const moveBy = (index, offset) => {
    const targetIndex = index + offset
    if (targetIndex < 0 || targetIndex >= blocks.length) return
    moveBlock(blocks[index].id, blocks[targetIndex].id)
  }

  const addBlock = (type) => {
    const definition = NEW_BLOCKS.find((item) => item.type === type)
    if (!definition || blocks.length >= maxBlocks) return
    setBlocks((current) => [
      ...current,
      { id: `${type}-${crypto.randomUUID().slice(0, 8)}`, type, enabled: true, ...definition.value },
    ])
  }

  const handleImageUpload = async (block, field, label, event) => {
    const file = event.target.files?.[0]
    if (!file) return
    if (!file.type.startsWith('image/')) {
      toast.error('Choose an image file')
      event.target.value = ''
      return
    }
    setUploadingId(block.id)
    try {
      const imageUrl = await uploadCatalogImage(token, file, { requirePublic: true })
      updateBlock(block.id, { [field]: imageUrl })
      toast.success(`${label} uploaded`)
    } catch (err) {
      toast.error(err.message || `${label} upload failed`)
    } finally {
      setUploadingId(null)
      event.target.value = ''
    }
  }

  const handleSave = async () => {
    const trimmedSubject = subject.trim()
    if (!trimmedSubject) {
      toast.error('Enter an email subject before saving.')
      return
    }
    if (trimmedSubject.length > 255) {
      toast.error('Email subject must be 255 characters or fewer.')
      return
    }

    // ✅ SARI VALIDATION HATA DI GAYI HAI

    setSaving(true)
    try {
      const updateTemplate = isOrderUpdate
        ? updateOrderUpdateEmailTemplate
        : updateAbandonedCartEmailTemplate
      
      const normalizedBlocks = blocks.map((block) => ({
        ...block,
        ...(block.type === 'banner' && uploadedImagePath(block.imageUrl)
          ? { imageUrl: uploadedImagePath(block.imageUrl) }
          : {}),
        ...(block.type === 'brandHeader' && uploadedImagePath(block.logoUrl)
          ? { logoUrl: uploadedImagePath(block.logoUrl) }
          : {}),
      }))

      const template = await updateTemplate(token, { subject: trimmedSubject, blocks: normalizedBlocks })
      setSubject(template.subject)
      setBlocks(template.blocks?.length ? template.blocks : blocks)
      toast.success('Email template saved')
    } catch (err) {
      toast.error(err.message || 'Failed to save email template')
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
    <div className="space-y-6">
      <PageHeader
        title={isOrderUpdate ? 'Order Update Email' : 'Abandoned Cart Email'}
        description={
          isOrderUpdate
            ? 'Design the email customers receive when their order status changes.'
            : 'Arrange content blocks, upload a banner, and preview the email customers will receive.'
        }
      />

      {/* ---------- Full-width subject bar ---------- */}
      <Card>
        <CardContent className="grid gap-3 pt-6 md:grid-cols-[1fr_auto] md:items-end">
          <div className="grid gap-2">
            <Label htmlFor="email-subject" className="text-base font-semibold">
              Email subject
            </Label>
            <Input
              id="email-subject"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              disabled={!canEdit}
              maxLength={255}
              required
              placeholder={defaultSubject}
            />
            <p className="text-xs text-muted-foreground">
              Tokens: {'{{firstName}}'}, {'{{customerName}}'}, {'{{couponCode}}'},{' '}
              {'{{discountPercent}}'}, {'{{expiresAt}}'}, {'{{cartExpiresAt}}'},{' '}
              {'{{restaurantName}}'}, {'{{brandName}}'}
              {isOrderUpdate ? (
                <>
                  , {'{{orderId}}'}, {'{{orderStatus}}'}, {'{{orderTotal}}'}, {'{{orderDate}}'},{' '}
                  {'{{branchName}}'}, {'{{rejectionReason}}'}
                </>
              ) : null}
            </p>
          </div>
          <div className="flex items-center justify-between gap-2 md:flex-col md:items-end">
            <span className="text-xs text-muted-foreground">{subject.trim().length}/255</span>
            <Button onClick={handleSave} disabled={saving || !canEdit}>
              {saving ? (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              ) : (
                <Save className="mr-2 h-4 w-4" />
              )}
              Save template
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* ---------- Two-column workspace ---------- */}
      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        
        {/* ----- LEFT: editor column (Fixed Height + Independent Scroll) ----- */}
        <div className="flex flex-col xl:sticky xl:top-4 xl:h-[calc(100vh-10rem)]">
          
          <div className="flex items-center justify-between mb-3 shrink-0">
            <div>
              <h2 className="text-sm font-semibold">Content blocks</h2>
              <p className="text-xs text-muted-foreground">
                Drag to reorder. {blocks.length}/{maxBlocks} blocks · {enabledCount} enabled
              </p>
            </div>
          </div>

          {/* Scrollable area for blocks ONLY */}
          <div className="flex-1 overflow-y-auto pr-2 space-y-3 pb-4">
            {blocks.map((block, index) => (
              <BlockCard
                key={block.id}
                block={block}
                index={index}
                total={blocks.length}
                canEdit={canEdit}
                isDragged={draggedId === block.id}
                onDragStart={() => setDraggedId(block.id)}
                onDragEnd={() => setDraggedId(null)}
                onDragOver={(e) => e.preventDefault()}
                onDrop={() => {
                  if (draggedId) moveBlock(draggedId, block.id)
                  setDraggedId(null)
                }}
                onMoveUp={() => moveBy(index, -1)}
                onMoveDown={() => moveBy(index, 1)}
                onToggleEnabled={(enabled) => updateBlock(block.id, { enabled })}
                updateBlock={updateBlock}
                uploadingId={uploadingId}
                onBannerUpload={(event) => handleImageUpload(block, 'imageUrl', 'Banner', event)}
                onLogoUpload={(event) => handleImageUpload(block, 'logoUrl', 'Logo', event)}
              />
            ))}
          </div>

          {/* Fixed Action Area at the bottom */}
          <div className="pt-3 mt-1 border-t bg-background shrink-0">
            {canEdit ? (
              <div className="flex flex-wrap gap-2 mb-3">
                {NEW_BLOCKS.map((item) => (
                  <Button
                    key={item.type}
                    type="button"
                    variant="outline"
                    size="sm"
                    className="h-8 text-xs"
                    onClick={() => addBlock(item.type)}
                    disabled={blocks.length >= maxBlocks}
                  >
                    <Plus className="mr-1 h-3.5 w-3.5" />
                    {item.label}
                  </Button>
                ))}
              </div>
            ) : null}
          </div>
        </div>

        {/* ----- RIGHT: preview column ----- */}
        <div className="space-y-3 xl:sticky xl:top-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="flex items-center gap-2 text-sm font-semibold">
                <PanelRight className="h-4 w-4 text-muted-foreground" />
                Live preview
              </h2>
              <p className="text-xs text-muted-foreground">
                Example customer and sample cart items.
              </p>
            </div>
            <span className="rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-medium text-slate-600">
              {enabledCount} block{enabledCount === 1 ? '' : 's'} visible
            </span>
          </div>

          <EmailPreview subject={subject} blocks={blocks} templateType={templateType} brandName={brandName} />
        </div>
      </div>
    </div>
  )
}