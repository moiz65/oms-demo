// All hosts come from restaurant-admin/.env (VITE_API_URL / VITE_API_ORIGIN).
// Dev default: Vite proxy (/api → localhost:5000).
const BACKEND_ORIGIN = import.meta.env.VITE_API_ORIGIN || 'http://localhost:5000'
const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:5000/api'

export class ApiError extends Error {
  constructor(message, status) {
    super(message)
    this.name = 'ApiError'
    this.status = status
  }
}

export function isUnauthorizedError(err) {
  return err instanceof ApiError && err.status === 401
}

async function parseResponse(response) {
  const body = await response.json().catch(() => ({}))
  if (!response.ok) {
    throw new ApiError(body.message || 'Request failed', response.status)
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

export async function fetchOrderById(token, id) {
  const data = await apiRequest(`/orders/${encodeURIComponent(id)}`, { token })
  return data.order
}

/** Daily shift closing: per-branch + combined for a Pakistan business date. */
export async function fetchShiftClosing(token, params = {}) {
  const query = new URLSearchParams(
    Object.fromEntries(
      Object.entries(params).filter(([, v]) => v != null && v !== '' && v !== 'all'),
    ),
  ).toString()
  const path = query ? `/reports/shift-closing?${query}` : '/reports/shift-closing'
  return apiRequest(path, { token })
}

export async function fetchReportData(token, type, params = {}) {
  const query = new URLSearchParams(
    Object.fromEntries(
      Object.entries(params).filter(([, value]) => value != null && value !== ''),
    ),
  ).toString()
  const path = query ? `/reports/${type}?${query}` : `/reports/${type}`
  return apiRequest(path, { token })
}

export async function createOrder(token, payload) {
  const data = await apiRequest('/orders', {
    method: 'POST',
    token,
    body: payload,
  })
  return data.order
}

export async function reserveOrderToken(token, branchId) {
  const data = await apiRequest('/orders/token-reservations', {
    method: 'POST',
    token,
    body: { branchId },
  })
  return data.reservation
}

export async function updateOrderStatusRequest(token, id, status, rejectionReason) {
  const body = { status }
  if (rejectionReason) body.rejectionReason = rejectionReason
  const data = await apiRequest(`/orders/${id}/status`, {
    method: 'PATCH',
    token,
    body,
  })
  return data.order
}

export async function fetchRiders(token) {
  return (await apiRequest('/orders/riders', { token })).riders
}

export async function fetchRides(token) {
  return (await apiRequest('/orders/rides', { token })).orders
}

export async function assignRiderRequest(token, id, riderId) {
  const data = await apiRequest(`/orders/${id}/rider`, { method: 'PATCH', token, body: { riderId } })
  return data.order
}

export async function updateRideStatusRequest(token, id, status) {
  const data = await apiRequest(`/orders/rides/${id}/status`, { method: 'PATCH', token, body: { status } })
  return data.order
}

/** Move a pending order to another branch. */
export async function transferOrderRequest(token, id, payload) {
  const data = await apiRequest(`/orders/${id}/transfer`, {
    method: 'POST',
    token,
    body: payload,
  })
  return data
}

export async function deleteOrderRequest(token, id) {
  return apiRequest(`/orders/${id}`, {
    method: 'DELETE',
    token,
  })
}

export async function fetchCustomers(token, params = {}) {
  const query = new URLSearchParams(params).toString()
  const path = query ? `/customers?${query}` : '/customers'
  const data = await apiRequest(path, { token })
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

export async function fetchAppearanceSettings(token) {
  const data = await apiRequest('/settings/appearance', { token })
  return data.settings
}

export async function updateAppearanceSettings(token, darkPalette) {
  const data = await apiRequest('/settings/appearance', {
    method: 'PUT',
    token,
    body: { darkPalette },
  })
  return data.settings
}

export async function fetchTrackingSettings(token) {
  const data = await apiRequest('/settings/tracking', { token })
  return data.settings
}

export async function fetchPublicTrackingSettings() {
  const data = await parseResponse(
    await fetch(`${API_BASE}/public/tracking-settings`, { cache: 'no-store' })
  )
  return data.settings
}

export async function updateTrackingSettings(token, payload) {
  const data = await apiRequest('/settings/tracking', {
    method: 'PATCH',
    token,
    body: payload,
  })
  return data.settings
}

export async function fetchAbandonedCartEmailTemplate(token) {
  const data = await apiRequest('/settings/abandoned-cart-email', { token })
  return data.template
}

export async function updateAbandonedCartEmailTemplate(token, payload) {
  const data = await apiRequest('/settings/abandoned-cart-email', {
    method: 'PUT',
    token,
    body: payload,
  })
  return data.template
}

export async function fetchMetaPixelIntegration(token) {
  const data = await apiRequest('/settings/integrations/meta-pixel', { token })
  return data.integration
}

export async function connectMetaPixel(token, payload) {
  const data = await apiRequest('/settings/integrations/meta-pixel', {
    method: 'PUT',
    token,
    body: payload,
  })
  return data.integration
}

export async function fetchOrderUpdateEmailTemplate(token) {
  const data = await apiRequest('/settings/order-update-email', { token })
  return data.template
}

export async function updateOrderUpdateEmailTemplate(token, payload) {
  const data = await apiRequest('/settings/order-update-email', {
    method: 'PUT',
    token,
    body: payload,
  })
  return data.template
}

export async function setMetaPixelEnabled(token, enabled) {
  const data = await apiRequest('/settings/integrations/meta-pixel', {
    method: 'PATCH',
    token,
    body: { enabled },
  })
  return data.integration
}

export async function disconnectMetaPixel(token) {
  const data = await apiRequest('/settings/integrations/meta-pixel', {
    method: 'DELETE',
    token,
  })
  return data.integration
}

export async function fetchEnabledIntegrations(token) {
  const data = await apiRequest('/settings/integrations/enabled', { token })
  return data.integrations
}
export async function fetchThemeSettings(token) {
  const data = await apiRequest('/settings/theme', { token })
  return data.settings
}

export async function updateThemeSettings(token, payload) {
  const data = await apiRequest('/settings/theme', {
    method: 'PATCH',
    token,
    body: payload,
  })
  return data.settings
}

// Catalog
export async function fetchCatalogProducts(token, params = {}) {
  const query = new URLSearchParams(params).toString()
  const path = query ? `/catalog/products?${query}` : '/catalog/products'
  const data = await apiRequest(path, { token })
  return data.products
}

export async function createProductRequest(token, payload) {
  const data = await apiRequest('/catalog/products', { method: 'POST', token, body: payload })
  return data.product
}

async function downloadCatalogBinary(path, token, fallbackName) {
  const response = await fetch(`${API_BASE}${path}`, {
    method: 'GET',
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  })
  if (!response.ok) {
    const body = await response.json().catch(() => ({}))
    throw new ApiError(body.message || 'Download failed', response.status)
  }
  const blob = await response.blob()
  const disposition = response.headers.get('Content-Disposition') || ''
  const match = disposition.match(/filename="?([^"]+)"?/i)
  const filename = match?.[1] || fallbackName
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  URL.revokeObjectURL(url)
  return { filename }
}

function withBranchQuery(path, branchId) {
  if (!branchId || branchId === 'all') return path
  const join = path.includes('?') ? '&' : '?'
  return `${path}${join}branchId=${encodeURIComponent(branchId)}`
}

export async function downloadProductImportTemplate(token) {
  return downloadCatalogBinary(
    '/catalog/products/import-template',
    token,
    'product-import-template.xlsx',
  )
}

export async function exportProductsExcel(token, { branchId } = {}) {
  return downloadCatalogBinary(
    withBranchQuery('/catalog/products/export', branchId),
    token,
    `products-export-${new Date().toISOString().slice(0, 10)}.xlsx`,
  )
}

export async function importProductsExcel(
  token,
  file,
  { updateExisting = false, branchId } = {},
) {
  const formData = new FormData()
  formData.append('file', file)
  formData.append('updateExisting', updateExisting ? 'true' : 'false')
  if (branchId && branchId !== 'all') formData.append('branchId', branchId)
  const response = await fetch(`${API_BASE}/catalog/products/import`, {
    method: 'POST',
    headers: token ? { Authorization: `Bearer ${token}` } : {},
    body: formData,
  })
  const body = await response.json().catch(() => ({}))
  if (!response.ok) throw new ApiError(body.message || 'Import failed', response.status)
  return body.data
}

export async function downloadOrderImportTemplate(token, { branchId } = {}) {
  return downloadCatalogBinary(
    withBranchQuery('/orders/import-template', branchId),
    token,
    'order-import-template.xlsx',
  )
}

export async function exportOrdersExcel(token, { branchId } = {}) {
  return downloadCatalogBinary(
    withBranchQuery('/orders/export', branchId),
    token,
    `orders-export-${new Date().toISOString().slice(0, 10)}.xlsx`,
  )
}

export async function importOrdersExcel(token, file, { branchId } = {}) {
  const formData = new FormData()
  formData.append('file', file)
  if (branchId && branchId !== 'all') formData.append('branchId', branchId)
  const response = await fetch(`${API_BASE}/orders/import`, {
    method: 'POST',
    headers: token ? { Authorization: `Bearer ${token}` } : {},
    body: formData,
  })
  const body = await response.json().catch(() => ({}))
  if (!response.ok) throw new ApiError(body.message || 'Import failed', response.status)
  return body.data
}

export async function downloadDataPackTemplate(token, { branchId, seedProducts = true } = {}) {
  const path = withBranchQuery('/catalog/data-pack/template', branchId)
  const join = path.includes('?') ? '&' : '?'
  return downloadCatalogBinary(
    `${path}${join}seedProducts=${seedProducts ? 'true' : 'false'}`,
    token,
    'restaurant-data-pack-template.xlsx',
  )
}

export async function exportDataPackExcel(token, { branchId } = {}) {
  return downloadCatalogBinary(
    withBranchQuery('/catalog/data-pack/export', branchId),
    token,
    `restaurant-data-pack-${new Date().toISOString().slice(0, 10)}.xlsx`,
  )
}

export async function previewDataPackExcel(
  token,
  file,
  { branchId, productNameMap = {} } = {},
) {
  const formData = new FormData()
  formData.append('file', file)
  if (branchId && branchId !== 'all') formData.append('branchId', branchId)
  formData.append('productNameMap', JSON.stringify(productNameMap || {}))
  const response = await fetch(`${API_BASE}/catalog/data-pack/preview`, {
    method: 'POST',
    headers: token ? { Authorization: `Bearer ${token}` } : {},
    body: formData,
  })
  const body = await response.json().catch(() => ({}))
  if (!response.ok) throw new ApiError(body.message || 'Preview failed', response.status)
  return body.data
}

export async function importDataPackExcel(
  token,
  file,
  {
    updateExisting = false,
    branchId,
    createMissingProducts = false,
    productNameMap = {},
  } = {},
) {
  const formData = new FormData()
  formData.append('file', file)
  formData.append('updateExisting', updateExisting ? 'true' : 'false')
  formData.append('createMissingProducts', createMissingProducts ? 'true' : 'false')
  formData.append('productNameMap', JSON.stringify(productNameMap || {}))
  if (branchId && branchId !== 'all') formData.append('branchId', branchId)
  const response = await fetch(`${API_BASE}/catalog/data-pack/import`, {
    method: 'POST',
    headers: token ? { Authorization: `Bearer ${token}` } : {},
    body: formData,
  })
  const body = await response.json().catch(() => ({}))
  if (!response.ok) throw new ApiError(body.message || 'Data pack import failed', response.status)
  return body.data
}

export async function smartMapDataPackExcel(token, file, { useGemini = true } = {}) {
  const formData = new FormData()
  formData.append('file', file)
  formData.append('useGemini', useGemini ? 'true' : 'false')
  const response = await fetch(`${API_BASE}/catalog/data-pack/smart-map`, {
    method: 'POST',
    headers: token ? { Authorization: `Bearer ${token}` } : {},
    body: formData,
  })
  const body = await response.json().catch(() => ({}))
  if (!response.ok) throw new ApiError(body.message || 'Smart map failed', response.status)
  return body.data
}

export async function applySmartMapDataPackExcel(
  token,
  file,
  { useGemini = true, branchId, sheetMappings } = {},
) {
  const formData = new FormData()
  formData.append('file', file)
  formData.append('useGemini', useGemini ? 'true' : 'false')
  if (branchId && branchId !== 'all') formData.append('branchId', branchId)
  if (sheetMappings) formData.append('sheetMappings', JSON.stringify(sheetMappings))
  const response = await fetch(`${API_BASE}/catalog/data-pack/smart-map/apply`, {
    method: 'POST',
    headers: token ? { Authorization: `Bearer ${token}` } : {},
    body: formData,
  })
  if (!response.ok) {
    const body = await response.json().catch(() => ({}))
    throw new ApiError(body.message || 'Smart map apply failed', response.status)
  }
  const blob = await response.blob()
  const mappedFile = new File([blob], 'restaurant-data-pack-mapped.xlsx', {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  })
  // Also trigger download for the user
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = 'restaurant-data-pack-mapped.xlsx'
  document.body.appendChild(a)
  a.click()
  a.remove()
  URL.revokeObjectURL(url)
  return mappedFile
}

export async function updateProductRequest(token, id, payload) {
  const data = await apiRequest(`/catalog/products/${id}`, { method: 'PATCH', token, body: payload })
  return data.product
}

export async function deleteProductRequest(token, id) {
  return apiRequest(`/catalog/products/${id}`, { method: 'DELETE', token })
}

export async function fetchCatalogCategories(token, params = {}) {
  const query = new URLSearchParams(params).toString()
  const path = query ? `/catalog/categories?${query}` : '/catalog/categories'
  const data = await apiRequest(path, { token })
  return data.categories
}

export async function createCategoryRequest(token, payload) {
  const data = await apiRequest('/catalog/categories', { method: 'POST', token, body: payload })
  return data.category
}

export async function updateCategoryRequest(token, id, payload) {
  const data = await apiRequest(`/catalog/categories/${id}`, { method: 'PATCH', token, body: payload })
  return data.category
}

export async function deleteCategoryRequest(token, id) {
  return apiRequest(`/catalog/categories/${id}`, { method: 'DELETE', token })
}

export async function fetchCatalogBrands(token, params = {}) {
  const query = new URLSearchParams(params).toString()
  const path = query ? `/catalog/brands?${query}` : '/catalog/brands'
  const data = await apiRequest(path, { token })
  return data.brands
}

export async function createBrandRequest(token, payload) {
  const data = await apiRequest('/catalog/brands', { method: 'POST', token, body: payload })
  return data.brand
}

export async function updateBrandRequest(token, id, payload) {
  const data = await apiRequest(`/catalog/brands/${id}`, { method: 'PATCH', token, body: payload })
  return data.brand
}

export async function deleteBrandRequest(token, id) {
  return apiRequest(`/catalog/brands/${id}`, { method: 'DELETE', token })
}

export async function fetchCatalogAddons(token, params = {}) {
  const query = new URLSearchParams(params).toString()
  const path = query ? `/catalog/addons?${query}` : '/catalog/addons'
  const data = await apiRequest(path, { token })
  return data.addons
}

export async function createAddonRequest(token, payload) {
  const data = await apiRequest('/catalog/addons', { method: 'POST', token, body: payload })
  return data.addon
}

export async function updateAddonRequest(token, id, payload) {
  const data = await apiRequest(`/catalog/addons/${id}`, { method: 'PATCH', token, body: payload })
  return data.addon
}

export async function deleteAddonRequest(token, id) {
  return apiRequest(`/catalog/addons/${id}`, { method: 'DELETE', token })
}

export async function fetchCatalogMeals(token, params = {}) {
  const query = new URLSearchParams(params).toString()
  const path = query ? `/catalog/meals?${query}` : '/catalog/meals'
  const data = await apiRequest(path, { token })
  return data.meals
}

export async function createMealRequest(token, payload) {
  const data = await apiRequest('/catalog/meals', { method: 'POST', token, body: payload })
  return data.meal
}

export async function updateMealRequest(token, id, payload) {
  const data = await apiRequest(`/catalog/meals/${id}`, { method: 'PATCH', token, body: payload })
  return data.meal
}

export async function deleteMealRequest(token, id) {
  return apiRequest(`/catalog/meals/${id}`, { method: 'DELETE', token })
}

export async function fetchCatalogDrinks(token, params = {}) {
  const query = new URLSearchParams(params).toString()
  const path = query ? `/catalog/drinks?${query}` : '/catalog/drinks'
  const data = await apiRequest(path, { token })
  return data.drinks
}

export async function createDrinkRequest(token, payload) {
  const data = await apiRequest('/catalog/drinks', { method: 'POST', token, body: payload })
  return data.drink
}

export async function updateDrinkRequest(token, id, payload) {
  const data = await apiRequest(`/catalog/drinks/${id}`, { method: 'PATCH', token, body: payload })
  return data.drink
}

export async function deleteDrinkRequest(token, id) {
  return apiRequest(`/catalog/drinks/${id}`, { method: 'DELETE', token })
}

export async function fetchCatalogCoupons(token, params = {}) {
  const query = new URLSearchParams(params).toString()
  const path = query ? `/catalog/coupons?${query}` : '/catalog/coupons'
  const data = await apiRequest(path, { token })
  return data.coupons
}

export async function fetchCatalogCardOffers(token, params = {}) {
  const query = new URLSearchParams(params).toString()
  const path = query ? `/catalog/card-offers?${query}` : '/catalog/card-offers'
  const data = await apiRequest(path, { token })
  return data.cardOffers
}

export async function fetchCardOfferRequest(token, id) {
  const data = await apiRequest(`/catalog/card-offers/${id}`, { token })
  return data.cardOffer
}

export async function createCardOfferRequest(token, payload) {
  const data = await apiRequest('/catalog/card-offers', {
    method: 'POST',
    token,
    body: payload,
  })
  return data.cardOffer
}

export async function updateCardOfferRequest(token, id, payload) {
  const data = await apiRequest(`/catalog/card-offers/${id}`, {
    method: 'PATCH',
    token,
    body: payload,
  })
  return data.cardOffer
}

export async function deleteCardOfferRequest(token, id) {
  return apiRequest(`/catalog/card-offers/${id}`, { method: 'DELETE', token })
}

/** POS: match bank offer by offerId and/or BIN prefix against amount. */
export async function matchCardOfferRequest(token, payload) {
  const data = await apiRequest('/catalog/card-offers/match', {
    method: 'POST',
    token,
    body: payload,
  })
  return data
}

export async function createCouponRequest(token, payload) {
  const data = await apiRequest('/catalog/coupons', { method: 'POST', token, body: payload })
  return data.coupon
}

export async function updateCouponRequest(token, id, payload) {
  const data = await apiRequest(`/catalog/coupons/${id}`, { method: 'PATCH', token, body: payload })
  return data.coupon
}

export async function deleteCouponRequest(token, id) {
  return apiRequest(`/catalog/coupons/${id}`, { method: 'DELETE', token })
}

export async function fetchCatalogDiscounts(token, params = {}) {
  const query = new URLSearchParams(params).toString()
  const path = query ? `/catalog/discounts?${query}` : '/catalog/discounts'
  const data = await apiRequest(path, { token })
  return data.discounts
}

export async function createDiscountRequest(token, payload) {
  const data = await apiRequest('/catalog/discounts', { method: 'POST', token, body: payload })
  return data.discount
}

export async function updateDiscountRequest(token, id, payload) {
  const data = await apiRequest(`/catalog/discounts/${id}`, { method: 'PATCH', token, body: payload })
  return data.discount
}

export async function deleteDiscountRequest(token, id) {
  return apiRequest(`/catalog/discounts/${id}`, { method: 'DELETE', token })
}

export async function fetchCatalogOffers(token, params = {}) {
  const query = new URLSearchParams(params).toString()
  const path = query ? `/catalog/offers?${query}` : '/catalog/offers'
  const data = await apiRequest(path, { token })
  return data.offers
}

export async function createOfferRequest(token, payload) {
  const data = await apiRequest('/catalog/offers', { method: 'POST', token, body: payload })
  return data.offer
}

export async function updateOfferRequest(token, id, payload) {
  const data = await apiRequest(`/catalog/offers/${id}`, { method: 'PATCH', token, body: payload })
  return data.offer
}

export async function deleteOfferRequest(token, id) {
  return apiRequest(`/catalog/offers/${id}`, { method: 'DELETE', token })
}

export async function fetchCatalogDeals(token, params = {}) {
  const query = new URLSearchParams(params).toString()
  const path = query ? `/catalog/deals?${query}` : '/catalog/deals'
  const data = await apiRequest(path, { token })
  return data.deals
}

export async function createDealRequest(token, payload) {
  const data = await apiRequest('/catalog/deals', { method: 'POST', token, body: payload })
  return data.deal
}

export async function updateDealRequest(token, id, payload) {
  const data = await apiRequest(`/catalog/deals/${id}`, { method: 'PATCH', token, body: payload })
  return data.deal
}

export async function deleteDealRequest(token, id) {
  return apiRequest(`/catalog/deals/${id}`, { method: 'DELETE', token })
}

export async function fetchCatalogWebsiteSections(token, params = {}) {
  const query = new URLSearchParams(params).toString()
  const path = query ? `/catalog/sections?${query}` : '/catalog/sections'
  const data = await apiRequest(path, { token })
  return data.sections
}

export async function createWebsiteSectionRequest(token, payload) {
  const data = await apiRequest('/catalog/sections', { method: 'POST', token, body: payload })
  return data.section
}

export async function updateWebsiteSectionRequest(token, id, payload) {
  const data = await apiRequest(`/catalog/sections/${id}`, { method: 'PATCH', token, body: payload })
  return data.section
}

export async function deleteWebsiteSectionRequest(token, id) {
  return apiRequest(`/catalog/sections/${id}`, { method: 'DELETE', token })
}

export async function fetchCatalogCarts(token, params = {}) {
  const query = new URLSearchParams(params).toString()
  const path = query ? `/catalog/carts?${query}` : '/catalog/carts'
  const data = await apiRequest(path, { token })
  return data.carts
}

export async function sendCartOfferEmailRequest(token, id, payload) {
  return apiRequest(`/catalog/carts/${id}/offer-email`, {
    method: 'POST',
    token,
    body: payload,
  })
}

export async function updateCartRequest(token, id, payload) {
  const data = await apiRequest(`/catalog/carts/${id}`, {
    method: 'PATCH',
    token,
    body: payload,
  })
  return data.cart
}

export async function deleteCartRequest(token, id) {
  return apiRequest(`/catalog/carts/${id}`, { method: 'DELETE', token })
}

export async function uploadCatalogImage(token, file, { requirePublic = false } = {}) {
  const formData = new FormData()
  formData.append('image', file)
  const response = await fetch(`${API_BASE}/catalog/upload`, {
    method: 'POST',
    headers: token ? { Authorization: `Bearer ${token}` } : {},
    body: formData,
  })
  const body = await response.json().catch(() => ({}))
  if (!response.ok) throw new Error(body.message || 'Upload failed')
  const url = body.data.url
  return requirePublic && !url.startsWith('/uploads/') ? resolveMediaUrl(url) : url
}

export async function generateCatalogImageRequest(token, { title, description, kind }) {
  const data = await apiRequest('/catalog/generate-image', {
    method: 'POST',
    token,
    body: { title, description, kind },
  })
  return data
}

function apiOrigin() {
  if (API_BASE.startsWith('http')) return API_BASE.replace(/\/api\/?$/, '')
  if (import.meta.env.VITE_API_ORIGIN) return BACKEND_ORIGIN
  return import.meta.env.DEV ? BACKEND_ORIGIN : window.location.origin
}

export function resolveMediaUrl(path) {
  if (!path) return ''
  if (path.startsWith('http://') || path.startsWith('https://') || path.startsWith('data:')) {
    return path
  }
  if (path.startsWith('/uploads')) return `${apiOrigin()}${path}`
  if (path.length <= 4) return '' // emoji placeholder
  return path.startsWith('/') ? `${apiOrigin()}${path}` : `${apiOrigin()}/${path}`
}

export async function fetchOrderReviews(token, params = {}) {
  const query = new URLSearchParams(params).toString()
  const path = query ? `/reviews?${query}` : '/reviews'
  const data = await apiRequest(path, { token })
  return data.reviews
}

export async function updateOrderReviewRequest(token, id, payload) {
  const data = await apiRequest(`/reviews/${id}`, {
    method: 'PATCH',
    token,
    body: payload,
  })
  return data.review
}

export async function deleteOrderReviewRequest(token, id) {
  return apiRequest(`/reviews/${id}`, {
    method: 'DELETE',
    token,
  })
}

export async function fetchReviewSettings(token) {
  const data = await apiRequest('/settings/reviews', { token })
  return data.settings
}

export async function updateReviewSettings(token, payload) {
  const data = await apiRequest('/settings/reviews', {
    method: 'PATCH',
    token,
    body: payload,
  })
  return data.settings
}

export async function fetchPaymentGateways(token) {
  const data = await apiRequest('/catalog/payment-gateways', { token })
  return data.paymentGateways
}

export async function createPaymentGatewayRequest(token, payload) {
  const data = await apiRequest('/catalog/payment-gateways', {
    method: 'POST',
    token,
    body: payload,
  })
  return data.paymentGateway
}

export async function updatePaymentGatewayRequest(token, id, payload) {
  const data = await apiRequest(`/catalog/payment-gateways/${id}`, {
    method: 'PATCH',
    token,
    body: payload,
  })
  return data.paymentGateway
}

export async function deletePaymentGatewayRequest(token, id) {
  return apiRequest(`/catalog/payment-gateways/${id}`, {
    method: 'DELETE',
    token,
  })
}

export async function fetchShippingMethods(token) {
  const data = await apiRequest('/catalog/shipping-methods', { token })
  return data.shippingMethods
}

export async function createShippingMethodRequest(token, payload) {
  const data = await apiRequest('/catalog/shipping-methods', {
    method: 'POST',
    token,
    body: payload,
  })
  return data.shippingMethod
}

export async function updateShippingMethodRequest(token, id, payload) {
  const data = await apiRequest(`/catalog/shipping-methods/${id}`, {
    method: 'PATCH',
    token,
    body: payload,
  })
  return data.shippingMethod
}

export async function deleteShippingMethodRequest(token, id) {
  return apiRequest(`/catalog/shipping-methods/${id}`, {
    method: 'DELETE',
    token,
  })
}

export async function fetchDeliveryChargeSettings(token) {
  const data = await apiRequest('/settings/delivery-charges', { token })
  return data.settings
}

export async function updateDeliveryChargeSettingsRequest(token, payload) {
  const data = await apiRequest('/settings/delivery-charges', {
    method: 'PATCH',
    token,
    body: payload,
  })
  return data.settings
}

export async function fetchDeliveryAreas(token, params = {}) {
  const query = new URLSearchParams(params).toString()
  const path = query ? `/settings/delivery-areas?${query}` : '/settings/delivery-areas'
  const data = await apiRequest(path, { token })
  return data.areas || []
}

export async function createDeliveryAreaRequest(token, payload) {
  const data = await apiRequest('/settings/delivery-areas', {
    method: 'POST',
    token,
    body: payload,
  })
  return data.area
}

export async function updateDeliveryAreaRequest(token, id, payload) {
  const data = await apiRequest(`/settings/delivery-areas/${id}`, {
    method: 'PATCH',
    token,
    body: payload,
  })
  return data.area
}

export async function deleteDeliveryAreaRequest(token, id) {
  return apiRequest(`/settings/delivery-areas/${id}`, {
    method: 'DELETE',
    token,
  })
}

export async function fetchBranches(token) {
  const data = await apiRequest('/catalog/branches', { token })
  return data.branches
}

export async function createBranchRequest(token, payload) {
  const data = await apiRequest('/catalog/branches', { method: 'POST', token, body: payload })
  return data.branch
}

export async function updateBranchRequest(token, id, payload) {
  const data = await apiRequest(`/catalog/branches/${id}`, { method: 'PATCH', token, body: payload })
  return data.branch
}

export async function deleteBranchRequest(token, id) {
  return apiRequest(`/catalog/branches/${id}`, { method: 'DELETE', token })
}

export async function fetchAdminUsers(token) {
  const data = await apiRequest('/catalog/users', { token })
  return data.users
}

export async function createAdminUserRequest(token, payload) {
  const data = await apiRequest('/catalog/users', { method: 'POST', token, body: payload })
  return data.user
}

export async function updateAdminUserRequest(token, id, payload) {
  const data = await apiRequest(`/catalog/users/${id}`, { method: 'PATCH', token, body: payload })
  return data.user
}

export async function deleteAdminUserRequest(token, id) {
  return apiRequest(`/catalog/users/${id}`, { method: 'DELETE', token })
}

export async function fetchPermissions(token) {
  const data = await apiRequest('/catalog/permissions', { token })
  return data.permissions
}

export async function fetchRoles(token) {
  const data = await apiRequest('/catalog/roles', { token })
  return data.roles
}

export async function createRoleRequest(token, payload) {
  const data = await apiRequest('/catalog/roles', { method: 'POST', token, body: payload })
  return data.role
}

export async function updateRoleRequest(token, id, payload) {
  const data = await apiRequest(`/catalog/roles/${id}`, { method: 'PATCH', token, body: payload })
  return data.role
}

export async function deleteRoleRequest(token, id) {
  return apiRequest(`/catalog/roles/${id}`, { method: 'DELETE', token })
}

export async function fetchTaxCodes(token) {
  const data = await apiRequest('/catalog/tax-codes', { token })
  return data.taxCodes
}

export async function createTaxCodeRequest(token, payload) {
  const data = await apiRequest('/catalog/tax-codes', { method: 'POST', token, body: payload })
  return data.taxCode
}

export async function updateTaxCodeRequest(token, id, payload) {
  const data = await apiRequest(`/catalog/tax-codes/${id}`, { method: 'PATCH', token, body: payload })
  return data.taxCode
}

export async function deleteTaxCodeRequest(token, id) {
  return apiRequest(`/catalog/tax-codes/${id}`, { method: 'DELETE', token })
}

// Expenses
export async function fetchExpenseCategories(token, params = {}) {
  const query = new URLSearchParams(params).toString()
  const path = query ? `/expenses/categories?${query}` : '/expenses/categories'
  const data = await apiRequest(path, { token })
  return data.categories
}

export async function createExpenseCategoryRequest(token, payload) {
  const data = await apiRequest('/expenses/categories', { method: 'POST', token, body: payload })
  return data.category
}

export async function updateExpenseCategoryRequest(token, id, payload) {
  const data = await apiRequest(`/expenses/categories/${id}`, {
    method: 'PATCH',
    token,
    body: payload,
  })
  return data.category
}

export async function deleteExpenseCategoryRequest(token, id) {
  return apiRequest(`/expenses/categories/${id}`, { method: 'DELETE', token })
}

export async function fetchExpenses(token, params = {}) {
  const cleaned = Object.fromEntries(
    Object.entries(params).filter(([, v]) => v != null && v !== '' && v !== 'all'),
  )
  const query = new URLSearchParams(cleaned).toString()
  const path = query ? `/expenses?${query}` : '/expenses'
  const data = await apiRequest(path, { token })
  return data.expenses
}

export async function downloadExpenseImportTemplate(token) {
  return downloadCatalogBinary(
    '/expenses/import-template',
    token,
    'expense-import-template.xlsx',
  )
}

export async function exportExpensesExcel(token, params = {}) {
  const cleaned = Object.fromEntries(
    Object.entries(params).filter(([, v]) => v != null && v !== '' && v !== 'all'),
  )
  const query = new URLSearchParams(cleaned).toString()
  const path = query ? `/expenses/export?${query}` : '/expenses/export'
  return downloadCatalogBinary(
    path,
    token,
    `expenses-export-${new Date().toISOString().slice(0, 10)}.xlsx`,
  )
}

export async function importExpensesExcel(token, file, { branchId } = {}) {
  const formData = new FormData()
  formData.append('file', file)
  if (branchId && branchId !== 'all') formData.append('branchId', branchId)
  const response = await fetch(`${API_BASE}/expenses/import`, {
    method: 'POST',
    headers: token ? { Authorization: `Bearer ${token}` } : {},
    body: formData,
  })
  const body = await response.json().catch(() => ({}))
  if (!response.ok) throw new ApiError(body.message || 'Expense import failed', response.status)
  return body.data
}

export async function fetchProfitAndLoss(token, params = {}) {
  const cleaned = Object.fromEntries(
    Object.entries(params).filter(([, v]) => v != null && v !== '' && v !== 'all'),
  )
  const query = new URLSearchParams(cleaned).toString()
  const path = query ? `/reports/pnl?${query}` : '/reports/pnl'
  return apiRequest(path, { token })
}

export async function createExpenseRequest(token, payload) {
  const data = await apiRequest('/expenses', { method: 'POST', token, body: payload })
  return data.expense
}

export async function updateExpenseRequest(token, id, payload) {
  const data = await apiRequest(`/expenses/${id}`, { method: 'PATCH', token, body: payload })
  return data.expense
}

export async function deleteExpenseRequest(token, id) {
  return apiRequest(`/expenses/${id}`, { method: 'DELETE', token })
}

export async function validateCouponRequest(_token, { code, subtotal }) {
  const data = await apiRequest('/public/coupons/validate', {
    method: 'POST',
    body: { code, subtotal },
  })
  return data
}

export async function checkoutQuoteRequest(_token, { items, couponCode }) {
  const data = await apiRequest('/public/checkout/quote', {
    method: 'POST',
    body: { items, couponCode },
  })
  return data.quote
}
