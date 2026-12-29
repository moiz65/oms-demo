/**
 * Apply a marketing discount to a list price.
 * @returns {number|null} sale price, or null when no discount
 */
export function applyDiscountToPrice(listPrice, discount) {
  if (!discount) return null
  const price = Number(listPrice)
  if (!Number.isFinite(price) || price < 0) return null
  const value = Number(discount.value) || 0
  let sale
  if (discount.type === 'percentage') {
    sale = price * (1 - value / 100)
  } else {
    sale = price - value
  }
  sale = Math.max(0, Math.round(sale * 100) / 100)
  if (sale >= price) return null
  return sale
}

export function formatDiscountLabel(discount) {
  if (!discount) return ''
  const value =
    discount.type === 'percentage'
      ? `${discount.value}% off`
      : `Rs ${Number(discount.value || 0).toFixed(0)} off`
  return `${discount.name} (${value})`
}

/** Parse stored VARCHAR category into a list of names (or ['All']). */
export function parseDiscountCategories(category) {
  const raw = String(category ?? '').trim()
  if (!raw || raw.toLowerCase() === 'all') return ['All']
  const parts = raw
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)
  if (!parts.length || parts.some((p) => p.toLowerCase() === 'all')) return ['All']
  return parts
}

/** Serialize selected category names for the discounts.category VARCHAR field. */
export function serializeDiscountCategories(selected = []) {
  const list = (selected || []).map((s) => String(s).trim()).filter(Boolean)
  if (!list.length || list.some((p) => p.toLowerCase() === 'all')) return 'All'
  return list.join(', ')
}

/** True when discount applies to the given product category name. */
export function discountAppliesToCategory(discount, categoryName) {
  const cats = parseDiscountCategories(discount?.category)
  if (cats.includes('All')) return true
  if (!categoryName) return false
  const target = String(categoryName).trim().toLowerCase()
  return cats.some((c) => c.toLowerCase() === target)
}

/**
 * Apply active category discounts for a sales channel ('pos' | 'website') to products.
 * Products with their own sale price are left untouched.
 */
export function applyChannelDiscounts(products = [], categories = [], discounts = [], channel = 'pos', branchId = null, now = new Date()) {
  const names = new Map(categories.map((c) => [c.id, c.name]))
  const eligible = discounts.filter((d) => {
    if (!d.active || ![channel, 'all'].includes(d.channel || 'all')) return false
    if (d.branchId && branchId && d.branchId !== branchId) return false
    if (d.startDate && new Date(d.startDate) > now) return false
    if (d.endDate && new Date(d.endDate) < now) return false
    return Number(d.value) > 0
  })
  if (!eligible.length) return products

  return products.map((product) => {
    const hasProductSale = product.discountedPrice != null && product.discountedPrice !== ''
    if (hasProductSale && !product.variations?.some((variation) => variation.channelPriceOverride)) return product
    const categoryName = names.get(product.categoryId)
    const applicable = eligible.filter((d) => discountAppliesToCategory(d, categoryName))
    const originalPrice = product.channelPriceOverride ? product.channelOriginalPrice : product.price
    const originalSale = product.channelPriceOverride ? product.channelOriginalDiscountedPrice : product.discountedPrice
    const discount = (originalSale != null && originalSale !== '' ? applicable.find((candidate) => {
      const sale = applyDiscountToPrice(originalPrice, candidate)
      return sale != null && Math.abs(sale - Number(originalSale)) < 0.02
    }) : null) || applicable[0]
    if (!discount) return product
    const apply = (item) => {
      if (item.discountedPrice != null && item.discountedPrice !== '') return item
      const sale = applyDiscountToPrice(item.price, discount)
      return sale == null ? item : { ...item, discountedPrice: sale }
    }
    const priced = apply(product)
    return product.variations?.length
      ? { ...priced, variations: product.variations.map((variation) =>
          hasProductSale && !variation.channelPriceOverride ? variation : apply(variation),
        ) }
      : priced
  })
}

/** Display string for table / labels. */
export function formatDiscountCategories(discount) {
  return parseDiscountCategories(discount?.category).join(', ')
}

/** Best-effort reverse match when editing a product that already has a sale price */
export function findMatchingDiscount(listPrice, salePrice, discounts = []) {
  if (salePrice == null || salePrice === '') return ''
  const sale = Number(salePrice)
  const price = Number(listPrice)
  if (!Number.isFinite(sale) || !Number.isFinite(price)) return ''
  const active = discounts.filter((d) => d.active !== false)
  for (const d of active) {
    const computed = applyDiscountToPrice(price, d)
    if (computed != null && Math.abs(computed - sale) < 0.02) return d.id
  }
  return ''
}
