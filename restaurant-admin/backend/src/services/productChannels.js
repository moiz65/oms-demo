import { ApiError } from '../utils/response.js'

export const PRODUCT_CHANNELS = ['pos', 'website', 'foodpanda']

function normalizePrice(value) {
  if (value == null || value === '') return null
  if ((typeof value !== 'string' && typeof value !== 'number') ||
      (typeof value === 'string' && !value.trim())) {
    throw new ApiError(400, 'Channel price must be a non-negative amount')
  }
  const price = Number(value)
  if (!Number.isFinite(price) || price < 0 || price > 9999999999.99) {
    throw new ApiError(400, 'Channel price must be a non-negative amount')
  }
  return Math.round(price * 100) / 100
}

export function normalizeChannelPrices(value, existing = null) {
  if (value === undefined) return existing
  if (value === null) return null
  if (typeof value !== 'object' || Array.isArray(value)) {
    throw new ApiError(400, 'Channel prices must be an object')
  }
  return Object.fromEntries(PRODUCT_CHANNELS.map((channel) => [channel, normalizePrice(value[channel])]))
}

export function normalizeChannelSettings(value, existing = null) {
  if (value === undefined) return existing
  if (value === null) return null
  if (typeof value !== 'object' || Array.isArray(value)) {
    throw new ApiError(400, 'Channel settings must be an object')
  }
  return Object.fromEntries(PRODUCT_CHANNELS.map((channel) => {
    const setting = value[channel] ?? {}
    if (typeof setting !== 'object' || Array.isArray(setting) ||
        (setting.enabled !== undefined && typeof setting.enabled !== 'boolean')) {
      throw new ApiError(400, `Invalid ${channel} channel settings`)
    }
    return [channel, { enabled: setting.enabled !== false, price: normalizePrice(setting.price) }]
  }))
}

export function isProductEnabledForChannel(product, channel) {
  return product.channelSettings?.[channel]?.enabled !== false
}

export function isDealEnabledForChannel(deal, productsById, channel) {
  return (deal.items || []).every((item) => {
    if (!item.productId) return true
    const product = productsById.get(item.productId)
    return !product || isProductEnabledForChannel(product, channel)
  })
}

export function priceProductForChannel(product, channel) {
  const apply = (item, override) => override == null || override === ''
    ? item
    : {
        ...item, price: Number(override), discountedPrice: null, channelPriceOverride: true,
        channelOriginalPrice: item.price, channelOriginalDiscountedPrice: item.discountedPrice,
      }
  const priced = apply(product, product.channelSettings?.[channel]?.price)
  return {
    ...priced,
    variations: product.variations?.map((variation) =>
      apply(variation, variation.channelPrices?.[channel]),
    ) ?? null,
  }
}
