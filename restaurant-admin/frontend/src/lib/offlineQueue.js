import { ApiError, createOrder } from '@/lib/api'

const KEY = 'pos-offline-orders'
const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'

const read = () => {
  try {
    return JSON.parse(localStorage.getItem(KEY) || '[]')
  } catch {
    return []
  }
}
const write = (list) => {
  localStorage.setItem(KEY, JSON.stringify(list))
  window.dispatchEvent(new Event('offline-queue-changed'))
}

/** Client-made order id: the server rejects a repeat id (409), so a retry can never double-book a sale. */
export function newClientOrderId() {
  const bytes = crypto.getRandomValues(new Uint8Array(8))
  return Array.from(bytes, (b) => ALPHABET[b % ALPHABET.length]).join('')
}

export const queuedCount = () => read().length

export function queueOrder(payload) {
  write([...read(), payload])
}

/** Send queued orders. Returns { synced, failed }. Stops quietly while still offline. */
export async function flushQueue(token) {
  let synced = 0
  let failed = 0
  const rest = []
  const list = read()
  for (let i = 0; i < list.length; i++) {
    try {
      await createOrder(token, list[i])
      synced++
    } catch (err) {
      if (err instanceof ApiError && err.status === 409) continue // already on the server
      if (!(err instanceof ApiError)) {
        rest.push(...list.slice(i)) // network down: keep the rest for next time
        break
      }
      failed++ // server refused it (e.g. validation): keep a copy so the sale is not lost
      localStorage.setItem('pos-offline-failed', JSON.stringify([...JSON.parse(localStorage.getItem('pos-offline-failed') || '[]'), { payload: list[i], error: err.message }]))
    }
  }
  write(rest)
  return { synced, failed }
}
