import * as catalog from '../models/catalog.model.js'
import { ApiError } from '../utils/response.js'
import { newId } from '../utils/ids.js'
import { parseBranchId, parseBranchScope } from '../utils/branchQuery.js'

function requireString(value, field) {
  if (!value || !String(value).trim()) {
    throw new ApiError(400, `${field} is required`)
  }
  return String(value).trim()
}

function resolveBranchId(body, existing = null) {
  if (body.branchId !== undefined) return parseBranchScope(body.branchId)
  if (existing) return existing.branchId ?? null
  return null
}

function roundMoney(n) {
  return Math.round((Number(n) || 0) * 100) / 100
}

/** Normalize one or many BIN prefixes (4–8 digits). */
export function normalizeBinPrefixes(value) {
  const list = Array.isArray(value)
    ? value
    : String(value || '')
        .split(/[\s,;]+/)
        .map((s) => s.trim())

  return [
    ...new Set(
      list
        .map((s) => String(s).replace(/\D/g, ''))
        .filter((s) => s.length >= 4 && s.length <= 8),
    ),
  ]
}

function normalizeWeekdays(value) {
  if (value == null || value === '' || value === 'all') return null
  const list = Array.isArray(value) ? value : String(value).split(/[\s,]+/)
  const days = [
    ...new Set(
      list
        .map((d) => Number(d))
        .filter((d) => Number.isInteger(d) && d >= 0 && d <= 6),
    ),
  ]
  return days.length ? days : null
}

function normalizeDateOnly(value) {
  if (value === undefined || value === null || value === '') return null
  const d = value instanceof Date ? value : new Date(value)
  if (Number.isNaN(d.getTime())) return null
  const pad = (n) => String(n).padStart(2, '0')
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`
}

function toDateOnly(value) {
  if (!value) return null
  if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}/.test(value)) {
    return value.slice(0, 10)
  }
  const d = value instanceof Date ? value : new Date(value)
  if (Number.isNaN(d.getTime())) return null
  return d.toISOString().slice(0, 10)
}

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

export function offerMatchesBin(offer, binInput) {
  const bin = String(binInput || '').replace(/\D/g, '')
  if (!bin) return false
  const prefixes = Array.isArray(offer?.binPrefixes) ? offer.binPrefixes : []
  if (!prefixes.length) return true
  return prefixes.some((p) => {
    const prefix = String(p || '').replace(/\D/g, '')
    return prefix && bin.startsWith(prefix)
  })
}

export function pickCardOffer(offers, { offerId, bin, branchId, amount, now = new Date() } = {}) {
  const list = (offers || []).filter((o) => isCardOfferAvailable(o, { branchId, now }))

  if (offerId) {
    const found = list.find((o) => o.id === offerId)
    if (!found) return null
    if (bin && found.binPrefixes?.length && !offerMatchesBin(found, bin)) return null
    return found
  }

  if (!bin) return null
  return list.find((o) => offerMatchesBin(o, bin)) || null
}

function normalizeOfferPayload(body, existing = null) {
  return {
    name: requireString(body.name ?? existing?.name, 'name'),
    bankName: requireString(body.bankName ?? existing?.bankName, 'bankName'),
    binPrefixes:
      body.binPrefixes !== undefined
        ? normalizeBinPrefixes(body.binPrefixes)
        : existing?.binPrefixes || [],
    type:
      body.type === 'fixed' || body.type === 'percentage'
        ? body.type
        : existing?.type || 'percentage',
    value: Number(body.value ?? existing?.value ?? 0),
    minOrder: Number(body.minOrder ?? existing?.minOrder ?? 0),
    maxDiscount:
      body.maxDiscount !== undefined
        ? body.maxDiscount === '' || body.maxDiscount == null
          ? null
          : Number(body.maxDiscount)
        : (existing?.maxDiscount ?? null),
    active:
      body.active === false
        ? 0
        : body.active === true
          ? 1
          : existing
            ? existing.active
              ? 1
              : 0
            : 1,
    startDate:
      body.startDate !== undefined
        ? normalizeDateOnly(body.startDate)
        : (existing?.startDate ?? null),
    endDate:
      body.endDate !== undefined ? normalizeDateOnly(body.endDate) : (existing?.endDate ?? null),
    weekdays:
      body.weekdays !== undefined
        ? normalizeWeekdays(body.weekdays)
        : (existing?.weekdays ?? null),
    branchId: resolveBranchId(body, existing),
  }
}

export async function listCardOffers(query = {}) {
  const branchId = parseBranchId(query)
  const offers = await catalog.findAllCardOffers({ branchId })
  if (query.active === '1' || query.active === 'true') {
    return offers.filter((o) =>
      isCardOfferAvailable(o, { branchId: branchId || undefined }),
    )
  }
  return offers
}

export async function getCardOffer(id) {
  const offer = await catalog.findCardOfferById(id)
  if (!offer) throw new ApiError(404, 'Card offer not found')
  return offer
}

export async function createCardOffer(body) {
  const data = normalizeOfferPayload(body)
  if (Number(data.value) < 0) throw new ApiError(400, 'value must be >= 0')
  if (data.type === 'percentage' && Number(data.value) > 100) {
    throw new ApiError(400, 'percentage value cannot exceed 100')
  }
  return catalog.insertCardOffer({
    id: body.id || newId('cardoff'),
    ...data,
  })
}

export async function updateCardOffer(id, body) {
  const existing = await catalog.findCardOfferById(id)
  if (!existing) throw new ApiError(404, 'Card offer not found')
  const data = normalizeOfferPayload(body, existing)
  if (Number(data.value) < 0) throw new ApiError(400, 'value must be >= 0')
  if (data.type === 'percentage' && Number(data.value) > 100) {
    throw new ApiError(400, 'percentage value cannot exceed 100')
  }
  return catalog.updateCardOfferRecord(id, data)
}

export async function removeCardOffer(id) {
  if (!(await catalog.deleteCardOfferRecord(id))) {
    throw new ApiError(404, 'Card offer not found')
  }
  return { id }
}

/**
 * Match a card offer for POS / checkout.
 * Body: { offerId?, bin?, branchId?, amount }
 */
export async function matchCardOffer(body = {}) {
  const amount = Number(body.amount ?? 0)
  if (!Number.isFinite(amount) || amount < 0) {
    throw new ApiError(400, 'amount is required')
  }

  const branchId = body.branchId ? parseBranchScope(body.branchId) : null
  const bin = String(body.bin || body.binPrefix || '').replace(/\D/g, '').slice(0, 8)
  const offerId = body.offerId ? String(body.offerId) : null

  if (!offerId && !bin) {
    throw new ApiError(400, 'offerId or bin is required')
  }

  const offers = await catalog.findAllCardOffers({ branchId: branchId || undefined })
  const offer = pickCardOffer(offers, {
    offerId,
    bin: bin || undefined,
    branchId: branchId || undefined,
    amount,
  })

  if (!offer) {
    return {
      matched: false,
      offer: null,
      discount: 0,
      amountDue: roundMoney(amount),
      bin: bin || null,
    }
  }

  const discount = computeCardOfferDiscount(offer, amount)
  return {
    matched: true,
    offer,
    discount,
    amountDue: roundMoney(Math.max(0, amount - discount)),
    bin: bin || null,
    matchedPrefix:
      bin && Array.isArray(offer.binPrefixes)
        ? offer.binPrefixes.find((p) => bin.startsWith(String(p).replace(/\D/g, ''))) || null
        : null,
  }
}
