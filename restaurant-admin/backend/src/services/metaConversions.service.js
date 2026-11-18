import crypto from 'crypto'
import config from '../config/index.js'
import { getEnabledMetaCredentials } from './integration.service.js'

function sha256(value) {
  const normalized = String(value || '').trim().toLowerCase()
  if (!normalized) return null
  return crypto.createHash('sha256').update(normalized).digest('hex')
}

function normalizePhone(phone) {
  const digits = String(phone || '').replace(/\D/g, '')
  return digits || null
}

function resolveAccessToken() {
  if (config.meta.accessToken) return config.meta.accessToken
  const { appId, appSecret } = config.meta
  if (appId && appSecret) return `${appId}|${appSecret}`
  return ''
}

/**
 * Send Purchase to Meta Conversions API. Soft-fails — never throws to callers.
 * Uses the same event_id as the browser Pixel (order.id) for deduplication.
 */
export async function sendPurchaseEvent(order, extras = {}) {
  const integration = await getEnabledMetaCredentials()
  if (integration?.disabled) {
    return { skipped: true, reason: 'Meta Pixel integration is disabled' }
  }
  const pixelId = integration?.pixelId || config.meta.pixelId
  const accessToken = integration?.accessToken || resolveAccessToken()
  if (!pixelId || !accessToken) {
    return { skipped: true, reason: 'Meta CAPI not configured' }
  }
  if (!order?.id) {
    return { skipped: true, reason: 'Missing order id' }
  }

  const value = Number(order.total)
  if (!Number.isFinite(value) || value < 0) {
    return { skipped: true, reason: 'Invalid order total' }
  }

  const contents = (order.items || []).map((item) => ({
    id: String(item.productId || item.id || item.name || 'item'),
    quantity: Math.max(1, Number(item.qty) || 1),
    item_price: Number(item.price) || 0,
  }))

  const userData = {}
  const emailHash = sha256(order.customerEmail)
  if (emailHash) userData.em = [emailHash]
  const phoneHash = sha256(normalizePhone(order.customerPhone))
  if (phoneHash) userData.ph = [phoneHash]

  const eventSourceUrl =
    extras.eventSourceUrl ||
    config.meta.eventSourceUrl ||
    undefined

  const payload = {
    data: [
      {
        event_name: 'Purchase',
        event_time: Math.floor(Date.now() / 1000),
        event_id: String(order.id),
        action_source: 'website',
        ...(eventSourceUrl ? { event_source_url: eventSourceUrl } : {}),
        user_data: userData,
        custom_data: {
          currency: 'PKR',
          value,
          content_type: 'product',
          contents,
          num_items: contents.reduce((sum, c) => sum + c.quantity, 0),
          order_id: String(order.id),
        },
      },
    ],
  }

  if (config.meta.testEventCode) {
    payload.test_event_code = config.meta.testEventCode
  }

  const url = `https://graph.facebook.com/${config.meta.apiVersion}/${encodeURIComponent(pixelId)}/events?access_token=${encodeURIComponent(accessToken)}`

  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    })
    const body = await res.json().catch(() => ({}))
    if (!res.ok) {
      console.warn('[meta-capi] Purchase failed', res.status, body)
      return { ok: false, status: res.status, body }
    }
    return { ok: true, body }
  } catch (err) {
    console.warn('[meta-capi] Purchase error', err?.message || err)
    return { ok: false, error: err?.message || String(err) }
  }
}
