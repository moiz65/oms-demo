/** Same rounding as backend `pricing.service.js`. */
export function roundMoney(n) {
  return Math.round((Number(n) || 0) * 100) / 100
}

/**
 * Inclusive: tax already inside price → extract with rate/(100+rate).
 * Exclusive: tax added on top → price × rate/100.
 */
export function computeLineTax(amount, rate, mode) {
  const base = roundMoney(amount)
  const r = Number(rate) || 0
  if (!base || !r) return { net: base, tax: 0, gross: base }
  if (mode === 'exclusive') {
    const tax = roundMoney(base * (r / 100))
    return { net: base, tax, gross: roundMoney(base + tax) }
  }
  const tax = roundMoney(base * (r / (100 + r)))
  return { net: roundMoney(base - tax), tax, gross: base }
}

/**
 * Cart tax totals for POS (matches backend quoteCart tax rules after discount share).
 * Line prices are menu / POS unit prices (before exclusive tax).
 */
export function computePosCartTax(cart = [], discountAmt = 0, shippingAmt = 0) {
  const lines = (cart || []).map((l) => ({
    productId: l.productId || null,
    name: l.name || 'Item',
    qty: Math.max(0, Number(l.qty) || 0),
    unitPrice: roundMoney(l.price),
    lineTotal: roundMoney(Number(l.price) * Number(l.qty)),
    taxCodeId: l.taxCodeId || null,
    taxCode: l.taxCode || null,
    taxName: l.taxName || null,
    taxRate: l.taxCodeId || l.taxRate ? Number(l.taxRate) || 0 : 0,
    taxMode: l.taxMode === 'exclusive' ? 'exclusive' : 'inclusive',
  }))

  const subtotal = roundMoney(lines.reduce((s, l) => s + l.lineTotal, 0))
  const discount = Math.min(subtotal, Math.max(0, roundMoney(discountAmt)))
  const shipping = Math.max(0, roundMoney(shippingAmt))

  let allocated = 0
  let taxAmount = 0
  let taxExclusive = 0
  let taxInclusive = 0
  const byCode = new Map()

  const pricedLines = lines.map((line, index) => {
    let share = 0
    if (discount > 0 && subtotal > 0) {
      if (index === lines.length - 1) {
        share = roundMoney(discount - allocated)
      } else {
        share = roundMoney(discount * (line.lineTotal / subtotal))
        allocated = roundMoney(allocated + share)
      }
    }
    const taxableBase = Math.max(0, roundMoney(line.lineTotal - share))
    const { tax, net } = computeLineTax(taxableBase, line.taxRate, line.taxMode)
    taxAmount = roundMoney(taxAmount + tax)
    if (line.taxMode === 'exclusive') {
      taxExclusive = roundMoney(taxExclusive + tax)
    } else if (tax > 0) {
      taxInclusive = roundMoney(taxInclusive + tax)
    }

    if (tax > 0 && (line.taxCodeId || line.taxRate)) {
      const key = `${line.taxCodeId || 'none'}:${line.taxMode}:${line.taxRate}`
      if (!byCode.has(key)) {
        byCode.set(key, {
          taxCodeId: line.taxCodeId,
          code: line.taxCode || null,
          name: line.taxName || line.taxCode || `Tax ${line.taxRate}%`,
          rate: line.taxRate,
          mode: line.taxMode,
          tax: 0,
        })
      }
      const row = byCode.get(key)
      row.tax = roundMoney(row.tax + tax)
    }

    return {
      ...line,
      discountShare: share,
      taxableBase,
      tax,
      net,
    }
  })

  const afterDiscount = roundMoney(Math.max(0, subtotal - discount))
  // Exclusive GST is added on top; inclusive GST is already inside menu prices.
  const total = roundMoney(afterDiscount + taxExclusive + shipping)

  return {
    subtotal,
    discount,
    shipping,
    taxAmount,
    taxExclusive,
    taxInclusive,
    total,
    lines: pricedLines,
    byCode: [...byCode.values()],
  }
}

/** Attach tax fields from a catalog product (+ optional taxCodes list for labels). */
export function taxFieldsFromProduct(product, taxCodes = []) {
  const taxCodeId = product?.taxCodeId || null
  const taxMode = product?.taxMode === 'exclusive' ? 'exclusive' : 'inclusive'
  const fromProductRate = product?.taxRate != null ? Number(product.taxRate) : null
  const catalog = Array.isArray(taxCodes)
    ? taxCodes.find((t) => t.id === taxCodeId)
    : null
  const taxRate = taxCodeId
    ? Number.isFinite(fromProductRate) && fromProductRate != null
      ? fromProductRate
      : Number(catalog?.rate) || 0
    : 0

  return {
    taxCodeId,
    taxMode,
    taxRate,
    taxCode: product?.taxCode || catalog?.code || null,
    taxName: catalog?.name || product?.taxCode || null,
  }
}
