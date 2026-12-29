import {
  DEFAULT_ABANDONED_CART_EMAIL_TEMPLATE,
  DEFAULT_ORDER_UPDATE_EMAIL_TEMPLATE,
} from '../constants/abandonedCartEmailDefaults.js'
import {
  findAbandonedCartEmailTemplate,
  findOrderUpdateEmailTemplate,
  saveOrderUpdateEmailTemplate,
  saveAbandonedCartEmailTemplate,
} from '../models/abandonedCartEmail.model.js'
import { ApiError } from '../utils/response.js'

const MAX_BLOCKS = 12

function validateUrl(value, field) {
  const url = String(value || '').trim()
  if (url) {
    let parsed
    try {
      parsed = new URL(url)
    } catch {
      throw new ApiError(400, `${field} must be a valid HTTPS URL`)
    }
    if (parsed.protocol !== 'https:' || !parsed.hostname || url.length > 2048) {
      throw new ApiError(400, `${field} must be a valid HTTPS URL`)
    }
  }
  return url
}

function validateImageUrl(value, field) {
  const url = String(value || '').trim()
  const normalizeUploadPath = (pathname) => {
    const match = pathname.match(/(?:^|\/)uploads\/([^/]+)$/i)
    if (!match || !/^[\w-]+\.(?:jpe?g|png|webp|gif)$/i.test(match[1])) return ''
    return `/uploads/${match[1]}`
  }
  const relativePath = normalizeUploadPath(url)
  if (relativePath) return relativePath
  try {
    const parsed = new URL(url)
    const uploadPath = normalizeUploadPath(parsed.pathname)
    if (uploadPath) return uploadPath
  } catch {
    return validateUrl(url, field)
  }
  return validateUrl(url, field)
}

function normalizeBlock(block, index, seenIds, defaultsList) {
  const blockTypes = new Set(defaultsList.map((item) => item.type))
  if (!block || typeof block !== 'object' || !blockTypes.has(block.type)) {
    throw new ApiError(400, `Block ${index + 1} has an invalid type`)
  }
  const id = String(block.id || '').trim()
  if (!id || id.length > 40 || seenIds.has(id)) {
    throw new ApiError(400, `Block ${index + 1} must have a unique ID`)
  }
  seenIds.add(id)

  const defaults = defaultsList.find((defaultBlock) => defaultBlock.type === block.type)
  const normalized = {
    ...defaults,
    id,
    type: block.type,
    enabled: block.enabled !== false,
  }
  const textFields = {
    brandHeader: ['tagline'],
    banner: ['overlayText'],
    urgency: ['text'],
    heading: ['text'],
    text: ['text'],
    items: ['title'],
    offers: ['title', 'couponText', 'deliveryText'],
    locations: ['title'],
    appPromo: ['text'],
    button: ['text'],
    trackingButton: ['text'],
    websiteButton: ['text'],
    footer: ['text'],
  }[block.type]

  for (const field of textFields) {
    const value = typeof block[field] === 'string' ? block[field] : normalized[field] || ''
    if (value.length > 2000) throw new ApiError(400, `${field} must be 2000 characters or fewer`)
    normalized[field] = value
  }

  if (block.type === 'brandHeader') {
    normalized.logoUrl = validateImageUrl(block.logoUrl ?? normalized.logoUrl, 'Logo image')
  }
  if (block.type === 'banner') {
    normalized.imageUrl = validateImageUrl(block.imageUrl ?? normalized.imageUrl, 'Banner image')
  }
  if (block.type === 'appPromo') {
    normalized.appStoreUrl = validateUrl(block.appStoreUrl ?? normalized.appStoreUrl, 'App Store badge')
    normalized.playStoreUrl = validateUrl(block.playStoreUrl ?? normalized.playStoreUrl, 'Google Play badge')
  }
  if (block.type === 'button') {
    normalized.url = validateUrl(block.url ?? normalized.url, 'Button link')
  }
  if (block.type === 'trackingButton') {
    normalized.url = validateUrl(block.url ?? normalized.url, 'Tracking website URL')
    if (normalized.enabled && !normalized.url) {
      throw new ApiError(400, 'Tracking website URL is required when the tracking button is enabled')
    }
    if (normalized.url) {
      const url = new URL(normalized.url)
      if (url.username || url.password || url.pathname !== '/' || url.search || url.hash) {
        throw new ApiError(400, 'Tracking website URL must be an HTTPS origin without a path')
      }
      normalized.url = url.origin
    }
  }
  if (block.type === 'websiteButton') {
    normalized.url = validateUrl(block.url ?? normalized.url, 'Website button URL')
    if (normalized.enabled && !normalized.url) {
      throw new ApiError(400, 'Website button URL is required when the button is enabled')
    }
    normalized.variant = ['primary', 'secondary', 'link'].includes(block.variant)
      ? block.variant
      : 'secondary'
  }
  if (block.type === 'banner') {
    if (normalized.overlayText.length > 2000) {
      throw new ApiError(400, 'overlayText must be 2000 characters or fewer')
    }
  }
  if (block.type === 'brandHeader' && normalized.tagline.length > 500) {
    throw new ApiError(400, 'tagline must be 500 characters or fewer')
  }
  if (block.type === 'items') {
    normalized.showImages = block.showImages === undefined ? Boolean(normalized.showImages) : Boolean(block.showImages)
    normalized.showSubtotal = block.showSubtotal === undefined ? Boolean(normalized.showSubtotal) : Boolean(block.showSubtotal)
  }
  return normalized
}

export async function getAbandonedCartEmailTemplate() {
  return findAbandonedCartEmailTemplate()
}

function normalizeTemplate(payload, defaultTemplate) {
  const hasTrackingButton = Array.isArray(payload?.blocks) && payload.blocks.some((block) => block?.type === 'trackingButton')
  const maxBlocks = defaultTemplate === DEFAULT_ORDER_UPDATE_EMAIL_TEMPLATE && hasTrackingButton ? MAX_BLOCKS + 1 : MAX_BLOCKS
  const subject = typeof payload?.subject === 'string' ? payload.subject.trim() : ''
  if (!subject || subject.length > 255) {
    throw new ApiError(400, 'Email subject is required and must be 255 characters or fewer')
  }
  if (!Array.isArray(payload?.blocks) || payload.blocks.length > maxBlocks) {
    throw new ApiError(400, `Email template must have between 1 and ${maxBlocks} blocks`)
  }

  const seenIds = new Set()
  const blocks = payload.blocks.map((block, index) =>
    normalizeBlock(block, index, seenIds, defaultTemplate.blocks),
  )
  if (blocks.filter((block) => block.type === 'trackingButton').length > 1) {
    throw new ApiError(400, 'Only one tracking button is allowed')
  }
  if (!blocks.some((block) => block.enabled)) {
    throw new ApiError(400, 'Enable at least one email block')
  }
  return { subject, blocks }
}

export async function updateAbandonedCartEmailTemplate(payload) {
  const template = normalizeTemplate(payload, DEFAULT_ABANDONED_CART_EMAIL_TEMPLATE)
  return saveAbandonedCartEmailTemplate(template)
}

export async function getOrderUpdateEmailTemplate() {
  return findOrderUpdateEmailTemplate()
}

export async function updateOrderUpdateEmailTemplate(payload) {
  const template = normalizeTemplate(payload, DEFAULT_ORDER_UPDATE_EMAIL_TEMPLATE)
  return saveOrderUpdateEmailTemplate(template)
}
