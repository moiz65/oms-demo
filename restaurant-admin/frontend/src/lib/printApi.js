// All hosts come from restaurant-admin/.env (VITE_API_URL / VITE_API_ORIGIN).
const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:5000/api'

async function printRequest(path, token, payload) {
  const res = await fetch(`${API_BASE}${path}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify(payload),
  })
  const body = await res.json().catch(() => ({}))
  if (!res.ok || body.success === false) {
    throw new Error(body.message || `Print failed (${res.status})`)
  }
  return body.data
}

export function printBoth(token, payload) {
  return printRequest('/print/both', token, payload)
}

export function printReceiptOnly(token, payload) {
  return printRequest('/print/receipt', token, payload)
}

export function printKOTOnly(token, payload) {
  return printRequest('/print/kot', token, payload)
}

export async function getPrinterStatus(token) {
  const res = await fetch(`${API_BASE}/print/status`, {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  })
  const body = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(body.message || 'Status failed')
  return body.data
}