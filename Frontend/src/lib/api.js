const API_BASE = import.meta.env.VITE_API_URL || '/api'

async function parseResponse(response) {
  const body = await response.json().catch(() => ({}))
  if (!response.ok) {
    throw new Error(body.message || 'Request failed')
  }
  return body.data
}

function buildHeaders(token, extra = {}) {
  const headers = { 'Content-Type': 'application/json', ...extra }
  if (token) headers.Authorization = `Bearer ${token}`
  return headers
}

async function apiRequest(path, { method = 'GET', token, body } = {}) {
  return parseResponse(
    await fetch(`${API_BASE}${path}`, {
      method,
      headers: buildHeaders(token),
      body: body ? JSON.stringify(body) : undefined,
    })
  )
}

export async function loginRequest(email, password) {
  return apiRequest('/auth/login', {
    method: 'POST',
    body: { email, password },
  })
}

export async function fetchProfile(token) {
  return apiRequest('/auth/me', { token })
}

export async function fetchOrders(token, params = {}) {
  const query = new URLSearchParams(params).toString()
  const path = query ? `/orders?${query}` : '/orders'
  const data = await apiRequest(path, { token })
  return data.orders
}

export async function createOrder(token, payload) {
  const data = await apiRequest('/orders', {
    method: 'POST',
    token,
    body: payload,
  })
  return data.order
}

export async function updateOrderStatusRequest(token, id, status) {
  const data = await apiRequest(`/orders/${id}/status`, {
    method: 'PATCH',
    token,
    body: { status },
  })
  return data.order
}

export async function fetchCustomers(token) {
  const data = await apiRequest('/customers', { token })
  return data.customers
}

export async function createCustomer(token, payload) {
  const data = await apiRequest('/customers', {
    method: 'POST',
    token,
    body: payload,
  })
  return data.customer
}

export async function deleteCustomerRequest(token, id) {
  return apiRequest(`/customers/${id}`, {
    method: 'DELETE',
    token,
  })
}
