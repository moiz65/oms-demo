import config from '../config/index.js'
import * as catalog from '../models/catalog.model.js'
import { ApiError } from '../utils/response.js'

function csvCell(value) {
  const text = String(value ?? '')
  return `"${text.replaceAll('"', '""')}"`
}

function csvRow(values) {
  return values.map(csvCell).join(',')
}

function absoluteUrl(value, baseUrl) {
  const raw = String(value || '').trim()
  if (!raw) return ''

  try {
    const url = new URL(raw, baseUrl)
    if (url.protocol !== 'https:' && url.hostname !== 'localhost' && url.hostname !== '127.0.0.1') {
      return ''
    }
    return url.toString()
  } catch {
    return ''
  }
}

function resolvePrice(product) {
  const price = Number(product.price)
  const discountedPrice = Number(product.discountedPrice)
  if (
    Number.isFinite(discountedPrice) &&
    discountedPrice > 0 &&
    discountedPrice < price
  ) {
    return discountedPrice
  }
  return price
}

export function buildMetaCatalogCsv(products, { websiteUrl, mediaBaseUrl }) {
  if (!websiteUrl) {
    throw new ApiError(503, 'Set META_CATALOG_WEBSITE_URL to the public website origin before using the Meta catalog feed')
  }

  const websiteOrigin = absoluteUrl(websiteUrl, websiteUrl)
  if (!websiteOrigin) {
    throw new ApiError(503, 'META_CATALOG_WEBSITE_URL must be a valid HTTPS website URL')
  }

  const homepageLink = new URL('/#menu', websiteOrigin).toString()
  const rows = [
    ['id', 'title', 'description', 'availability', 'condition', 'price', 'link', 'image_link'],
  ]

  for (const product of products) {
    if (!product.name?.trim() || product.status === 'inactive') continue

    const price = resolvePrice(product)
    if (!Number.isFinite(price) || price < 0) continue

    const imageUrl = absoluteUrl(product.image, mediaBaseUrl)
    if (!imageUrl) continue

    const stock = Number(product.stock)
    const outOfStock =
      product.status === 'out_of_stock' || (Number.isFinite(stock) && stock === 0)
    rows.push([
      product.id,
      product.name.trim(),
      product.description || product.name,
      outOfStock ? 'out of stock' : 'in stock',
      'new',
      `${price.toFixed(2)} PKR`,
      homepageLink,
      imageUrl,
    ])
  }

  return `\uFEFF${rows.map(csvRow).join('\r\n')}\r\n`
}

export async function getMetaCatalogFeed({ requestOrigin }) {
  const [products, addons, drinks, deals] = await Promise.all([
    catalog.findAllProducts(),
    catalog.findAllAddons(),
    catalog.findAllDrinks(),
    catalog.findAllDeals(),
  ])
  const catalogItems = [
    ...products,
    ...drinks,
    ...addons.map((addon) => ({
      ...addon,
      id: `addon:${addon.id}`,
      description: 'Extra / addon',
    })),
    ...deals.map((deal) => ({
      ...deal,
      id: `deal:${deal.id}`,
      name: deal.title,
      status: deal.active ? 'active' : 'inactive',
      stock: -1,
    })),
  ]
  return buildMetaCatalogCsv(catalogItems, {
    websiteUrl: config.meta.catalogWebsiteUrl,
    mediaBaseUrl: config.meta.catalogMediaBaseUrl || requestOrigin,
  })
}
