import bcrypt from 'bcryptjs'
import * as catalog from '../models/catalog.model.js'
import { ApiError } from '../utils/response.js'
import { newId } from '../utils/ids.js'

function slugify(text) {
  return String(text || '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
}

function requireString(value, field) {
  if (!value || !String(value).trim()) {
    throw new ApiError(400, `${field} is required`)
  }
  return String(value).trim()
}

// Categories
export async function listCategories() {
  return catalog.findAllCategories()
}

export async function createCategory(body) {
  const name = requireString(body.name, 'name')
  const slug = body.slug?.trim() || slugify(name)
  return catalog.insertCategory({
    id: body.id || newId('cat'),
    name,
    slug,
    image: body.image ?? '',
    sortOrder: Number(body.sortOrder ?? 0),
    isVisible: body.isVisible === false ? 0 : 1,
  })
}

export async function updateCategory(id, body) {
  const existing = await catalog.findCategoryById(id)
  if (!existing) throw new ApiError(404, 'Category not found')
  const name = requireString(body.name ?? existing.name, 'name')
  const slug = body.slug?.trim() || slugify(name)
  return catalog.updateCategoryRecord(id, {
    name,
    slug,
    image: body.image !== undefined ? body.image : existing.image,
    sortOrder: Number(body.sortOrder ?? existing.sortOrder ?? 0),
    isVisible: body.isVisible === false ? 0 : body.isVisible === true ? 1 : existing.isVisible ? 1 : 0,
  })
}

export async function removeCategory(id) {
  if (!(await catalog.deleteCategoryRecord(id))) throw new ApiError(404, 'Category not found')
  return { id }
}

// Brands
export async function listBrands() {
  return catalog.findAllBrands()
}

export async function createBrand(body) {
  const name = requireString(body.name, 'name')
  return catalog.insertBrand({
    id: body.id || newId('brand'),
    name,
    logo: body.logo ?? '',
  })
}

export async function updateBrand(id, body) {
  const existing = await catalog.findBrandById(id)
  if (!existing) throw new ApiError(404, 'Brand not found')
  return catalog.updateBrandRecord(id, {
    name: requireString(body.name ?? existing.name, 'name'),
    logo: body.logo ?? existing.logo,
  })
}

export async function removeBrand(id) {
  if (!(await catalog.deleteBrandRecord(id))) throw new ApiError(404, 'Brand not found')
  return { id }
}

// Addons
export async function listAddons() {
  return catalog.findAllAddons()
}

export async function createAddon(body) {
  return catalog.insertAddon({
    id: body.id || newId('addon'),
    name: requireString(body.name, 'name'),
    price: Number(body.price ?? 0),
    status: body.status === 'inactive' ? 'inactive' : 'active',
  })
}

export async function updateAddon(id, body) {
  const existing = await catalog.findAddonById(id)
  if (!existing) throw new ApiError(404, 'Addon not found')
  return catalog.updateAddonRecord(id, {
    name: requireString(body.name ?? existing.name, 'name'),
    price: Number(body.price ?? existing.price),
    status: body.status ?? existing.status,
  })
}

export async function removeAddon(id) {
  if (!(await catalog.deleteAddonRecord(id))) throw new ApiError(404, 'Addon not found')
  return { id }
}

// Drinks
export async function listDrinks() {
  return catalog.findAllDrinks()
}

export async function createDrink(body) {
  const stockRaw = body.stock
  const stock =
    stockRaw === '' || stockRaw === null || stockRaw === undefined
      ? -1
      : Number(stockRaw)
  return catalog.insertDrink({
    id: body.id || newId('drink'),
    name: requireString(body.name, 'name'),
    description: body.description ?? '',
    price: Number(body.price ?? 0),
    stock: Number.isFinite(stock) ? stock : -1,
    image: body.image ?? '',
    status: ['inactive', 'out_of_stock'].includes(body.status) ? body.status : 'active',
    sortOrder: Number(body.sortOrder ?? 0),
  })
}

export async function updateDrink(id, body) {
  const existing = await catalog.findDrinkById(id)
  if (!existing) throw new ApiError(404, 'Drink not found')
  const stock =
    body.stock !== undefined
      ? body.stock === '' || body.stock === null
        ? -1
        : Number(body.stock)
      : existing.stock
  return catalog.updateDrinkRecord(id, {
    name: requireString(body.name ?? existing.name, 'name'),
    description: body.description !== undefined ? body.description : existing.description,
    price: Number(body.price ?? existing.price),
    stock: Number.isFinite(stock) ? stock : -1,
    image: body.image !== undefined ? body.image : existing.image,
    status: body.status ?? existing.status,
    sortOrder: Number(body.sortOrder ?? existing.sortOrder),
  })
}

export async function removeDrink(id) {
  if (!(await catalog.deleteDrinkRecord(id))) throw new ApiError(404, 'Drink not found')
  return { id }
}

// Products
export async function listProducts() {
  return catalog.findAllProducts()
}

function normalizeAddonIds(body) {
  if (body.addonIds !== undefined) {
    return Array.isArray(body.addonIds) ? body.addonIds : []
  }
  if (Array.isArray(body.addons)) {
    return body.addons.map((a) => (typeof a === 'string' ? a : a?.id)).filter(Boolean)
  }
  return undefined
}

/** stock = -1 means unlimited (no stock tracking) */
function normalizeStock(value, fallback = 0) {
  if (value === 'unlimited' || value === Infinity) return -1
  const n = Number(value ?? fallback)
  if (!Number.isFinite(n)) return fallback
  return n < 0 ? -1 : Math.floor(n)
}

export async function createProduct(body) {
  const name = requireString(body.name, 'name')
  const price = Number(body.price ?? 0)
  const stock = normalizeStock(body.stock, 0)
  let status = body.status || 'active'
  // Only force out_of_stock when tracking stock and count is zero (not unlimited -1)
  if (stock === 0 && status === 'active') status = 'out_of_stock'
  const discountedPrice =
    body.discountedPrice == null || body.discountedPrice === ''
      ? null
      : Number(body.discountedPrice)
  return catalog.insertProduct({
    id: body.id || newId('prod'),
    name,
    categoryId: body.categoryId || null,
    brandId: body.brandId || null,
    price,
    discountedPrice,
    stock,
    status,
    image: body.image ?? '',
    description: body.description ?? '',
    tag: body.tag ?? '',
    rating: Number(body.rating ?? 4.5),
    isFeatured: body.isFeatured ? 1 : 0,
    sortOrder: Number(body.sortOrder ?? 0),
    sales: Number(body.sales ?? 0),
    addonIds: normalizeAddonIds(body) ?? [],
  })
}

export async function updateProduct(id, body) {
  const existing = await catalog.findProductById(id)
  if (!existing) throw new ApiError(404, 'Product not found')
  const stock = body.stock !== undefined ? normalizeStock(body.stock, existing.stock) : existing.stock
  let status = body.status ?? existing.status
  if (stock === 0 && status === 'active') status = 'out_of_stock'
  const discountedPrice =
    body.discountedPrice !== undefined
      ? body.discountedPrice == null || body.discountedPrice === ''
        ? null
        : Number(body.discountedPrice)
      : existing.discountedPrice
  const payload = {
    name: requireString(body.name ?? existing.name, 'name'),
    categoryId: body.categoryId !== undefined ? body.categoryId : existing.categoryId,
    brandId: body.brandId !== undefined ? body.brandId : existing.brandId,
    price: Number(body.price ?? existing.price),
    discountedPrice,
    stock,
    status,
    image: body.image !== undefined ? body.image : existing.image,
    description: body.description !== undefined ? body.description : existing.description,
    tag: body.tag !== undefined ? body.tag : existing.tag,
    rating: Number(body.rating ?? existing.rating ?? 4.5),
    isFeatured: body.isFeatured !== undefined ? (body.isFeatured ? 1 : 0) : existing.isFeatured ? 1 : 0,
    sortOrder: Number(body.sortOrder ?? existing.sortOrder ?? 0),
    sales: Number(body.sales ?? existing.sales),
  }
  const addonIds = normalizeAddonIds(body)
  if (addonIds !== undefined) payload.addonIds = addonIds
  return catalog.updateProductRecord(id, payload)
}

export async function removeProduct(id) {
  if (!(await catalog.deleteProductRecord(id))) throw new ApiError(404, 'Product not found')
  return { id }
}

export async function getPublicMenu() {
  const [categories, products, addons, drinks] = await Promise.all([
    catalog.findVisibleCategories(),
    catalog.findActiveProductsForMenu(),
    catalog.findActiveAddons(),
    catalog.findActiveDrinksForMenu(),
  ])
  return { categories, products, addons, drinks }
}

// Reviews
export async function listReviews() {
  return catalog.findAllReviews()
}

export async function createReview(body) {
  return catalog.insertReview({
    id: body.id || newId('rev'),
    productId: body.productId || null,
    customerName: requireString(body.customerName, 'customerName'),
    rating: Math.min(5, Math.max(1, Number(body.rating ?? 5))),
    comment: body.comment ?? '',
    status: body.status || 'pending',
    createdAt: body.createdAt || new Date(),
  })
}

export async function updateReview(id, body) {
  const existing = await catalog.findReviewById(id)
  if (!existing) throw new ApiError(404, 'Review not found')
  return catalog.updateReviewRecord(id, {
    productId: body.productId !== undefined ? body.productId : existing.productId,
    customerName: requireString(body.customerName ?? existing.customerName, 'customerName'),
    rating: Number(body.rating ?? existing.rating),
    comment: body.comment ?? existing.comment,
    status: body.status ?? existing.status,
  })
}

export async function removeReview(id) {
  if (!(await catalog.deleteReviewRecord(id))) throw new ApiError(404, 'Review not found')
  return { id }
}

// Coupons
export async function listCoupons() {
  return catalog.findAllCoupons()
}

export async function createCoupon(body) {
  return catalog.insertCoupon({
    id: body.id || newId('coup'),
    code: requireString(body.code, 'code').toUpperCase(),
    type: body.type === 'fixed' ? 'fixed' : 'percentage',
    value: Number(body.value ?? 0),
    minOrder: Number(body.minOrder ?? 0),
    maxUses: Number(body.maxUses ?? 0),
    usedCount: Number(body.usedCount ?? 0),
    expiry: normalizeDateTime(body.expiry),
    active: body.active === false ? 0 : 1,
  })
}

export async function updateCoupon(id, body) {
  const existing = await catalog.findCouponById(id)
  if (!existing) throw new ApiError(404, 'Coupon not found')
  return catalog.updateCouponRecord(id, {
    code: requireString(body.code ?? existing.code, 'code').toUpperCase(),
    type: body.type ?? existing.type,
    value: Number(body.value ?? existing.value),
    minOrder: Number(body.minOrder ?? existing.minOrder),
    maxUses: Number(body.maxUses ?? existing.maxUses),
    usedCount: Number(body.usedCount ?? existing.usedCount),
    expiry: body.expiry !== undefined ? normalizeDateTime(body.expiry) : existing.expiry,
    active: body.active === false ? 0 : body.active === true ? 1 : existing.active ? 1 : 0,
  })
}

export async function removeCoupon(id) {
  if (!(await catalog.deleteCouponRecord(id))) throw new ApiError(404, 'Coupon not found')
  return { id }
}

// Discounts
export async function listDiscounts() {
  return catalog.findAllDiscounts()
}

export async function createDiscount(body) {
  return catalog.insertDiscount({
    id: body.id || newId('disc'),
    name: requireString(body.name, 'name'),
    type: body.type === 'fixed' ? 'fixed' : 'percentage',
    value: Number(body.value ?? 0),
    category: body.category || 'All',
    active: body.active === false ? 0 : 1,
    startDate: normalizeDateTime(body.startDate),
    endDate: normalizeDateTime(body.endDate),
  })
}

export async function updateDiscount(id, body) {
  const existing = await catalog.findDiscountById(id)
  if (!existing) throw new ApiError(404, 'Discount not found')
  return catalog.updateDiscountRecord(id, {
    name: requireString(body.name ?? existing.name, 'name'),
    type: body.type ?? existing.type,
    value: Number(body.value ?? existing.value),
    category: body.category ?? existing.category,
    active: body.active === false ? 0 : body.active === true ? 1 : existing.active ? 1 : 0,
    startDate: body.startDate !== undefined ? normalizeDateTime(body.startDate) : existing.startDate,
    endDate: body.endDate !== undefined ? normalizeDateTime(body.endDate) : existing.endDate,
  })
}

export async function removeDiscount(id) {
  if (!(await catalog.deleteDiscountRecord(id))) throw new ApiError(404, 'Discount not found')
  return { id }
}

// Offers
export async function listOffers() {
  return catalog.findAllOffers()
}

export async function createOffer(body) {
  return catalog.insertOffer({
    id: body.id || newId('offer'),
    title: requireString(body.title, 'title'),
    type: body.type || 'bundle',
    conditions: body.conditions ?? '',
    active: body.active === false ? 0 : 1,
    startDate: normalizeDateTime(body.startDate),
    endDate: normalizeDateTime(body.endDate),
  })
}

export async function updateOffer(id, body) {
  const existing = await catalog.findOfferById(id)
  if (!existing) throw new ApiError(404, 'Offer not found')
  return catalog.updateOfferRecord(id, {
    title: requireString(body.title ?? existing.title, 'title'),
    type: body.type ?? existing.type,
    conditions: body.conditions ?? existing.conditions,
    active: body.active === false ? 0 : body.active === true ? 1 : existing.active ? 1 : 0,
    startDate: body.startDate !== undefined ? normalizeDateTime(body.startDate) : existing.startDate,
    endDate: body.endDate !== undefined ? normalizeDateTime(body.endDate) : existing.endDate,
  })
}

export async function removeOffer(id) {
  if (!(await catalog.deleteOfferRecord(id))) throw new ApiError(404, 'Offer not found')
  return { id }
}

function normalizeNullableId(value) {
  if (value === undefined || value === null || value === '' || value === '__none__') return null
  return String(value)
}

function normalizeDateTime(value) {
  if (value === undefined || value === null || value === '') return null
  const d = value instanceof Date ? value : new Date(value)
  if (Number.isNaN(d.getTime())) return null
  // MariaDB DATETIME expects 'YYYY-MM-DD HH:MM:SS' (not ISO with T/Z)
  const pad = (n) => String(n).padStart(2, '0')
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())} ${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}:${pad(d.getUTCSeconds())}`
}

// Deals
export async function listDeals() {
  return catalog.findAllDeals()
}

export async function getPublicDeals() {
  const deals = await catalog.findActiveScheduledDeals()
  const now = new Date()
  return deals.filter((deal) => isDealVisibleNow(deal, now))
}

function padTime(n) {
  return String(n).padStart(2, '0')
}

function currentTimeOfDay(date) {
  return `${padTime(date.getHours())}:${padTime(date.getMinutes())}:${padTime(date.getSeconds())}`
}

function normalizeTimeValue(value) {
  if (value == null || value === '') return null
  const str = String(value).trim()
  if (/^\d{2}:\d{2}$/.test(str)) return `${str}:00`
  if (/^\d{2}:\d{2}:\d{2}/.test(str)) return str.slice(0, 8)
  return null
}

export function isDealVisibleNow(deal, now = new Date()) {
  const days = deal.daysOfWeek
  if (Array.isArray(days) && days.length > 0 && !days.map(Number).includes(now.getDay())) {
    return false
  }
  const t = currentTimeOfDay(now)
  const start = normalizeTimeValue(deal.dailyStartTime)
  const end = normalizeTimeValue(deal.dailyEndTime)
  if (start && end) {
    if (start <= end) {
      if (t < start || t > end) return false
    } else {
      // overnight window e.g. 22:00–02:00
      if (t < start && t > end) return false
    }
  } else if (start && t < start) {
    return false
  } else if (end && t > end) {
    return false
  }
  return true
}

function normalizeDaysOfWeek(value) {
  if (value == null || value === '') return null
  if (!Array.isArray(value)) return null
  const days = [...new Set(value.map(Number).filter((n) => Number.isInteger(n) && n >= 0 && n <= 6))]
  if (!days.length || days.length === 7) return null // null = every day
  return days.sort((a, b) => a - b)
}

function normalizeDailyTime(value) {
  return normalizeTimeValue(value)
}

function normalizeDealItems(items) {
  if (!Array.isArray(items) || items.length === 0) {
    throw new ApiError(400, 'Add at least one item to the deal')
  }
  return items.map((item, index) => {
    const name = requireString(item.name, `items[${index}].name`)
    const qty = Math.max(1, Number(item.qty ?? 1))
    const unitPrice = Number(item.unitPrice ?? item.price ?? 0)
    if (!Number.isFinite(unitPrice) || unitPrice < 0) {
      throw new ApiError(400, `Invalid price for item: ${name}`)
    }
    const itemType = ['drink', 'addon'].includes(item.itemType) ? item.itemType : 'product'
    return {
      id: item.id || newId('di'),
      itemType,
      productId: itemType === 'product' ? normalizeNullableId(item.productId) : null,
      drinkId: itemType === 'drink' ? normalizeNullableId(item.drinkId) : null,
      addonId: itemType === 'addon' ? normalizeNullableId(item.addonId) : null,
      name,
      qty,
      unitPrice,
      sortOrder: Number(item.sortOrder ?? index),
    }
  })
}

async function validatePromoLinks({ couponId, discountId, offerId }) {
  if (couponId && !(await catalog.findCouponById(couponId))) {
    throw new ApiError(400, 'Coupon not found')
  }
  if (discountId && !(await catalog.findDiscountById(discountId))) {
    throw new ApiError(400, 'Discount not found')
  }
  if (offerId && !(await catalog.findOfferById(offerId))) {
    throw new ApiError(400, 'Offer not found')
  }
}

export async function createDeal(body) {
  const title = requireString(body.title, 'title')
  const items = normalizeDealItems(body.items)
  const couponId = normalizeNullableId(body.couponId)
  const discountId = normalizeNullableId(body.discountId)
  const offerId = normalizeNullableId(body.offerId)
  const startAt = normalizeDateTime(body.startAt)
  const endAt = normalizeDateTime(body.endAt)
  if (startAt && endAt && new Date(endAt) < new Date(startAt)) {
    throw new ApiError(400, 'End time must be after start time')
  }
  await validatePromoLinks({ couponId, discountId, offerId })

  const itemsTotal = items.reduce((sum, i) => sum + i.unitPrice * i.qty, 0)
  const price = Number(body.price ?? itemsTotal)
  const originalPrice =
    body.originalPrice === null || body.originalPrice === ''
      ? itemsTotal
      : body.originalPrice !== undefined
        ? Number(body.originalPrice)
        : itemsTotal

  const id = body.id || newId('deal')
  await catalog.insertDeal({
    id,
    title,
    description: body.description ?? '',
    badgeText: body.badgeText ?? '',
    image: body.image ?? '',
    price: Number.isFinite(price) ? price : 0,
    originalPrice: Number.isFinite(originalPrice) ? originalPrice : null,
    couponId,
    discountId,
    offerId,
    startAt,
    endAt,
    daysOfWeek: normalizeDaysOfWeek(body.daysOfWeek),
    dailyStartTime: normalizeDailyTime(body.dailyStartTime),
    dailyEndTime: normalizeDailyTime(body.dailyEndTime),
    showCountdown: body.showCountdown === false ? 0 : 1,
    active: body.active === false ? 0 : 1,
    sortOrder: Number(body.sortOrder ?? 0),
  })
  await catalog.replaceDealItems(id, items)
  return catalog.findDealById(id)
}

export async function updateDeal(id, body) {
  const existing = await catalog.findDealById(id)
  if (!existing) throw new ApiError(404, 'Deal not found')

  const couponId =
    body.couponId !== undefined ? normalizeNullableId(body.couponId) : existing.couponId
  const discountId =
    body.discountId !== undefined ? normalizeNullableId(body.discountId) : existing.discountId
  const offerId = body.offerId !== undefined ? normalizeNullableId(body.offerId) : existing.offerId

  const startAt = body.startAt !== undefined ? normalizeDateTime(body.startAt) : existing.startAt
  const endAt = body.endAt !== undefined ? normalizeDateTime(body.endAt) : existing.endAt
  if (startAt && endAt && new Date(endAt) < new Date(startAt)) {
    throw new ApiError(400, 'End time must be after start time')
  }
  await validatePromoLinks({ couponId, discountId, offerId })

  const items = body.items !== undefined ? normalizeDealItems(body.items) : existing.items
  const itemsTotal = items.reduce((sum, i) => sum + Number(i.unitPrice) * Number(i.qty), 0)
  const price = body.price !== undefined ? Number(body.price) : Number(existing.price ?? itemsTotal)
  let originalPrice = existing.originalPrice
  if (body.originalPrice !== undefined) {
    originalPrice =
      body.originalPrice === null || body.originalPrice === ''
        ? itemsTotal
        : Number(body.originalPrice)
  }

  await catalog.updateDealRecord(id, {
    title: requireString(body.title ?? existing.title, 'title'),
    description: body.description !== undefined ? body.description : existing.description,
    badgeText: body.badgeText !== undefined ? body.badgeText : existing.badgeText,
    image: body.image !== undefined ? body.image : existing.image,
    price: Number.isFinite(price) ? price : 0,
    originalPrice: originalPrice != null && Number.isFinite(Number(originalPrice))
      ? Number(originalPrice)
      : null,
    couponId,
    discountId,
    offerId,
    startAt,
    endAt,
    daysOfWeek:
      body.daysOfWeek !== undefined
        ? normalizeDaysOfWeek(body.daysOfWeek)
        : existing.daysOfWeek,
    dailyStartTime:
      body.dailyStartTime !== undefined
        ? normalizeDailyTime(body.dailyStartTime)
        : existing.dailyStartTime,
    dailyEndTime:
      body.dailyEndTime !== undefined
        ? normalizeDailyTime(body.dailyEndTime)
        : existing.dailyEndTime,
    showCountdown:
      body.showCountdown === false
        ? 0
        : body.showCountdown === true
          ? 1
          : existing.showCountdown
            ? 1
            : 0,
    active: body.active === false ? 0 : body.active === true ? 1 : existing.active ? 1 : 0,
    sortOrder: Number(body.sortOrder ?? existing.sortOrder),
  })
  if (body.items !== undefined) {
    await catalog.replaceDealItems(id, items)
  }
  return catalog.findDealById(id)
}

export async function removeDeal(id) {
  if (!(await catalog.deleteDealRecord(id))) throw new ApiError(404, 'Deal not found')
  return { id }
}

// Payment
export async function listPaymentGateways() {
  return catalog.findAllPaymentGateways()
}

export async function createPaymentGateway(body) {
  return catalog.insertPaymentGateway({
    id: body.id || newId('pay'),
    name: requireString(body.name, 'name'),
    description: body.description ?? '',
    icon: body.icon ?? '',
    enabled: body.enabled === false ? 0 : 1,
  })
}

export async function updatePaymentGateway(id, body) {
  const existing = await catalog.findPaymentGatewayById(id)
  if (!existing) throw new ApiError(404, 'Payment gateway not found')
  return catalog.updatePaymentGatewayRecord(id, {
    name: requireString(body.name ?? existing.name, 'name'),
    description: body.description ?? existing.description,
    icon: body.icon ?? existing.icon,
    enabled: body.enabled === false ? 0 : body.enabled === true ? 1 : existing.enabled ? 1 : 0,
  })
}

export async function removePaymentGateway(id) {
  if (!(await catalog.deletePaymentGatewayRecord(id))) {
    throw new ApiError(404, 'Payment gateway not found')
  }
  return { id }
}

// Shipping
export async function listShippingMethods() {
  return catalog.findAllShippingMethods()
}

export async function createShippingMethod(body) {
  return catalog.insertShippingMethod({
    id: body.id || newId('ship'),
    name: requireString(body.name, 'name'),
    description: body.description ?? '',
    price: Number(body.price ?? 0),
    estimatedTime: body.estimatedTime ?? '',
    enabled: body.enabled === false ? 0 : 1,
  })
}

export async function updateShippingMethod(id, body) {
  const existing = await catalog.findShippingMethodById(id)
  if (!existing) throw new ApiError(404, 'Shipping method not found')
  return catalog.updateShippingMethodRecord(id, {
    name: requireString(body.name ?? existing.name, 'name'),
    description: body.description ?? existing.description,
    price: Number(body.price ?? existing.price),
    estimatedTime: body.estimatedTime ?? existing.estimatedTime,
    enabled: body.enabled === false ? 0 : body.enabled === true ? 1 : existing.enabled ? 1 : 0,
  })
}

export async function removeShippingMethod(id) {
  if (!(await catalog.deleteShippingMethodRecord(id))) {
    throw new ApiError(404, 'Shipping method not found')
  }
  return { id }
}

// Carts
export async function listCarts() {
  return catalog.findAllCarts()
}

export async function createCart(body) {
  const items = Array.isArray(body.items) ? body.items : []
  const value =
    body.value != null
      ? Number(body.value)
      : items.reduce((sum, item) => sum + Number(item.qty || 1) * Number(item.price || 0), 0)
  return catalog.insertCart({
    id: body.id || newId('cart'),
    customerId: body.customerId || null,
    customerName: requireString(body.customerName, 'customerName'),
    email: body.email ?? '',
    items,
    value,
    abandonedAt: body.abandonedAt || new Date(),
    recovered: body.recovered ? 1 : 0,
  })
}

export async function updateCart(id, body) {
  const existing = await catalog.findCartById(id)
  if (!existing) throw new ApiError(404, 'Cart not found')
  const items = body.items !== undefined ? body.items : existing.items
  const value =
    body.value != null
      ? Number(body.value)
      : items.reduce((sum, item) => sum + Number(item.qty || 1) * Number(item.price || 0), 0)
  return catalog.updateCartRecord(id, {
    customerId: body.customerId !== undefined ? body.customerId : existing.customerId,
    customerName: requireString(body.customerName ?? existing.customerName, 'customerName'),
    email: body.email ?? existing.email,
    items,
    value,
    abandonedAt: body.abandonedAt || existing.abandonedAt,
    recovered: body.recovered === false ? 0 : body.recovered === true ? 1 : existing.recovered ? 1 : 0,
  })
}

export async function removeCart(id) {
  if (!(await catalog.deleteCartRecord(id))) throw new ApiError(404, 'Cart not found')
  return { id }
}

// Users
export async function listUsers() {
  return catalog.findAllUsers()
}

export async function createUser(body) {
  const name = requireString(body.name, 'name')
  const email = requireString(body.email, 'email').toLowerCase()
  const password = requireString(body.password, 'password')
  const passwordHash = await bcrypt.hash(password, 10)
  return catalog.insertUser({
    id: body.id || newId('user'),
    name,
    email,
    passwordHash,
    role: ['admin', 'manager', 'staff'].includes(body.role) ? body.role : 'staff',
    status: body.status === 'inactive' ? 'inactive' : 'active',
  })
}

export async function updateUser(id, body) {
  const existing = await catalog.findAdminUserById(id)
  if (!existing) throw new ApiError(404, 'User not found')
  const data = {
    name: requireString(body.name ?? existing.name, 'name'),
    email: requireString(body.email ?? existing.email, 'email').toLowerCase(),
    role: body.role ?? existing.role,
    status: body.status ?? existing.status,
  }
  if (body.password?.trim()) {
    data.passwordHash = await bcrypt.hash(body.password.trim(), 10)
  }
  return catalog.updateUserRecord(id, data)
}

export async function removeUser(id) {
  if (!(await catalog.deleteUserRecord(id))) throw new ApiError(404, 'User not found')
  return { id }
}
