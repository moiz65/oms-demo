import * as catalog from '../models/catalog.model.js'

export async function loadWebsiteDiscounts(branchId) {
  const [categories, discounts] = await Promise.all([
    catalog.findAllCategories({ branchId }),
    catalog.findAllDiscounts({ branchId }),
  ])
  return { categories, discounts }
}

export function applyWebsiteCategoryDiscounts(products, { categories, discounts }, branchId, now = new Date()) {
  return applyCategoryDiscounts(products, { categories, discounts }, branchId, 'website', now)
}

export function applyCategoryDiscounts(products, { categories, discounts }, branchId, channel, now = new Date()) {
  const names = new Map(categories.map((category) => [category.id, category.name]))
  const eligible = discounts.filter((discount) => {
    if (!discount.active || ![channel, 'all'].includes(discount.channel)) return false
    if (discount.branchId && discount.branchId !== branchId) return false
    if (discount.startDate && new Date(discount.startDate) > now) return false
    if (discount.endDate && new Date(discount.endDate) < now) return false
    return Number.isFinite(Number(discount.value)) && Number(discount.value) > 0
  })

  return products.map((product) => {
    const hasProductSale = product.discountedPrice != null && product.discountedPrice !== ''
    if (hasProductSale && !product.variations?.some((variation) => variation.channelPriceOverride)) return product
    const categoryName = String(names.get(product.categoryId) || '').trim().toLowerCase()
    const applicable = eligible.filter((candidate) => {
      const selected = String(candidate.category || 'All')
        .split(',')
        .map((name) => name.trim().toLowerCase())
      return selected.includes('all') || (categoryName && selected.includes(categoryName))
    })
    const originalPrice = product.channelPriceOverride ? product.channelOriginalPrice : product.price
    const originalSale = product.channelPriceOverride ? product.channelOriginalDiscountedPrice : product.discountedPrice
    const discount = (originalSale != null && originalSale !== '' ? applicable.find((candidate) => {
      const price = Number(originalPrice)
      const value = Number(candidate.value)
      const sale = candidate.type === 'percentage' ? price * (1 - value / 100) : price - value
      return Math.abs(Math.max(0, Math.round(sale * 100) / 100) - Number(originalSale)) < 0.02
    }) : null) || applicable[0]
    if (!discount) return product

    const apply = (item) => {
      if (item.discountedPrice != null && item.discountedPrice !== '') return item
      const price = Number(item.price)
      if (!Number.isFinite(price) || price <= 0) return item
      const value = Number(discount.value)
      const sale = discount.type === 'percentage' ? price * (1 - value / 100) : price - value
      const discountedPrice = Math.max(0, Math.round(sale * 100) / 100)
      return discountedPrice < price ? { ...item, discountedPrice } : item
    }

    const priced = apply(product)
    return product.variations?.length
      ? { ...priced, variations: product.variations.map((variation) =>
          hasProductSale && !variation.channelPriceOverride ? variation : apply(variation),
        ) }
      : priced
  })
}
