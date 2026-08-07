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
