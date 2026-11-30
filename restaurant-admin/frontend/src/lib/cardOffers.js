function roundMoney(n) {
  return Math.round((Number(n) || 0) * 100) / 100
}

function toDateOnly(value) {
  if (!value) return null
  const d = value instanceof Date ? value : new Date(value)
  if (Number.isNaN(d.getTime())) return null
  return d.toISOString().slice(0, 10)
}

/** Whether an offer is active for branch / day / date window. */
export function isCardOfferAvailable(offer, { branchId, now = new Date() } = {}) {
  if (!offer || !offer.active) return false
  if (offer.branchId && branchId && offer.branchId !== branchId) return false

  const today = toDateOnly(now)
  const start = toDateOnly(offer.startDate)
  const end = toDateOnly(offer.endDate)
  if (start && today && today < start) return false
  if (end && today && today > end) return false

  const weekdays = Array.isArray(offer.weekdays) ? offer.weekdays : null
  if (weekdays?.length) {
    const day = now.getDay()
    if (!weekdays.map(Number).includes(day)) return false
  }
  return true
}

export function computeCardOfferDiscount(offer, amount) {
  const base = Math.max(0, Number(amount) || 0)
  if (!offer || base <= 0) return 0
  if (Number(offer.minOrder || 0) > base) return 0

  let discount = 0
  if (offer.type === 'fixed') {
    discount = Number(offer.value) || 0
  } else {
    discount = (base * (Number(offer.value) || 0)) / 100
  }
  if (offer.maxDiscount != null && offer.maxDiscount !== '') {
    discount = Math.min(discount, Number(offer.maxDiscount) || 0)
  }
  return roundMoney(Math.min(base, Math.max(0, discount)))
}

function normalizeBin(value) {
  return String(value || '').replace(/\D/g, '')
}

export function offerMatchesBin(offer, binInput) {
  const bin = normalizeBin(binInput)
  if (!bin) return false
  const prefixes = Array.isArray(offer?.binPrefixes) ? offer.binPrefixes : []
  if (!prefixes.length) return true
  return prefixes.some((p) => {
    const prefix = normalizeBin(p)
    return prefix && bin.startsWith(prefix)
  })
}

/**
 * All available offers whose BIN prefixes match the input.
 * When several match, prefer the highest discount for the amount.
 */
export function findOffersByBin(offers, { bin, branchId, amount, now = new Date() } = {}) {
  const digits = normalizeBin(bin)
  if (digits.length < 4) return []
  const list = (offers || []).filter((o) => isCardOfferAvailable(o, { branchId, now }))
  return list
    .filter((o) => offerMatchesBin(o, digits))
    .sort(
      (a, b) =>
        computeCardOfferDiscount(b, amount) - computeCardOfferDiscount(a, amount) ||
        String(a.name || '').localeCompare(String(b.name || '')),
    )
}

/**
 * Pick a card offer by explicit id, or by BIN match among available offers.
 */
export function matchCardOffer(
  offers,
  { offerId, bin, branchId, amount, now = new Date(), requireBinMatch = false } = {},
) {
  const list = (offers || []).filter((o) => isCardOfferAvailable(o, { branchId, now }))
  if (offerId) {
    const found = list.find((o) => o.id === offerId)
    if (!found) return null
    const hasBinRules = Array.isArray(found.binPrefixes) && found.binPrefixes.length > 0
    if (bin && hasBinRules && !offerMatchesBin(found, bin)) {
      return null
    }
    if (requireBinMatch && hasBinRules && (!bin || !offerMatchesBin(found, bin))) {
      return null
    }
    return found
  }
  const byBin = findOffersByBin(offers, { bin, branchId, amount, now })
  return byBin[0] || null
}
