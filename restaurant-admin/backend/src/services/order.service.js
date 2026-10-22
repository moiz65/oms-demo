import crypto from 'crypto'
import pool from '../config/database.js'
import { ApiError } from '../utils/response.js'
import {
  findAllOrders,
  findOrderById,
  insertOrder,
  updateOrderStatusRecord,
  deleteOrderRecord,
  buildOrderItems,
} from '../models/order.model.js'
import {
  findCustomerById,
  findCustomerByEmail,
  insertCustomer,
  refreshCustomerStats,
} from '../models/customer.model.js'
import * as catalog from '../models/catalog.model.js'
import { quoteCart } from './pricing.service.js'
import { newOrderTrackId } from '../utils/ids.js'

const VALID_STATUSES = ['pending', 'confirmed', 'preparing', 'delivered', 'rejected', 'cancelled']

function actorHasExactPermission(actor, key) {
  const list = Array.isArray(actor?.permissions) ? actor.permissions : []
  return list.includes(key)
}

async function allocateOrderId(preferred) {
  if (preferred?.trim()) {
    const id = preferred.trim()
    const existing = await findOrderById(id)
    if (existing) throw new ApiError(409, 'Order id already exists')
    return id
  }
  for (let attempt = 0; attempt < 8; attempt++) {
    const id = newOrderTrackId(6)
    const existing = await findOrderById(id)
    if (!existing) return id
  }
  return newOrderTrackId(8)
}

export async function listOrders(query = {}) {
  return findAllOrders({
    status: query.status,
    group: query.group,
    branchId: query.branchId || null,
  })
}

function isSameLocalDay(dateInput) {
  if (!dateInput) return false
  const d = dateInput instanceof Date ? dateInput : new Date(dateInput)
  if (Number.isNaN(d.getTime())) return false
  const now = new Date()
  return (
    d.getFullYear() === now.getFullYear() &&
    d.getMonth() === now.getMonth() &&
    d.getDate() === now.getDate()
  )
}

function buildSalesMetrics(deliveredOrders) {
  const totalRevenue = deliveredOrders.reduce((sum, o) => sum + (Number(o.total) || 0), 0)
  const deliveredCount = deliveredOrders.length
  const avgOrderValue = deliveredCount > 0 ? totalRevenue / deliveredCount : 0

  const todayOrders = deliveredOrders.filter((o) => isSameLocalDay(o.createdAt))
  const todayRevenue = todayOrders.reduce((sum, o) => sum + (Number(o.total) || 0), 0)

  let cash = 0
  let card = 0
  let online = 0
  deliveredOrders.forEach((o) => {
    const text = (o.notes || '').toLowerCase()
    const amt = Number(o.total) || 0
    if (text.includes('card') || text.includes('pos')) {
      card += amt
    } else if (text.includes('online') || text.includes('stripe') || text.includes('bank')) {
      online += amt
    } else {
      cash += amt
    }
  })

  return {
    totalRevenue,
    deliveredCount,
    avgOrderValue,
    todayRevenue,
    todayCount: todayOrders.length,
    paymentBreakdown: { cash, card, online },
  }
}

function buildItemBreakdown(deliveredOrders) {
  const map = new Map()
  for (const order of deliveredOrders) {
    for (const item of order.items || []) {
      const key = item.name || 'Unknown Item'
      const qty = Number(item.qty || 1)
      const price = Number(item.price || 0)
      const revenue = qty * price

      if (!map.has(key)) {
        map.set(key, { name: key, qty: 0, revenue: 0, orderCount: 0 })
      }
      const curr = map.get(key)
      curr.qty += qty
      curr.revenue += revenue
      curr.orderCount += 1
    }
  }
  return [...map.values()].sort((a, b) => b.revenue - a.revenue)
}

export async function listSales(query = {}) {
  const orders = await listOrders({
    group: 'sales',
    branchId: query.branchId || null,
  })
  return {
    orders,
    metrics: buildSalesMetrics(orders),
    itemBreakdown: buildItemBreakdown(orders),
  }
}

export async function getOrder(id) {
  const order = await findOrderById(id)
  if (!order) throw new ApiError(404, 'Order not found')
  return order
}

async function resolveCustomer(connection, payload) {
  // POS walk-in: track on the order only — do not create a Customers row
  const isWalkIn =
    payload.walkIn === true ||
    payload.isWalkIn === true ||
    payload.guest === true

  if (isWalkIn && !payload.customerId) {
    return {
      id: null,
      name: payload.customerName?.trim() || 'Walk-in Customer',
      email: null,
      phone: payload.customerPhone?.trim() || null,
    }
  }

  if (payload.customerId) {
    const customer = await findCustomerById(payload.customerId)
    if (!customer) throw new ApiError(404, 'Customer not found')
    return customer
  }

  const email = payload.customerEmail?.trim().toLowerCase()
  if (email) {
    const existing = await findCustomerByEmail(email)
    if (existing) return existing
  }

  if (!payload.customerName?.trim()) {
    throw new ApiError(400, 'Customer name is required')
  }

  // Creating a real customer requires a usable contact (email or phone)
  const phone = payload.customerPhone?.trim() || null
  if (!email && !phone) {
    throw new ApiError(400, 'Email or phone is required to save a customer')
  }

  const id = crypto.randomUUID()
  const customer = {
    id,
    name: payload.customerName.trim(),
    email: email || `pos_${id.slice(0, 8)}@saved.local`,
    phone,
    totalOrders: 0,
    spent: 0,
    joinedAt: new Date(),
    branchId: payload.branchId || null,
  }

  await insertCustomer(connection, customer)
  return customer
}

function appendPromoNote(notes, couponCode) {
  const base = notes?.trim() || ''
  if (!couponCode) return base || null
  if (base.includes(`Promo code: ${couponCode}`)) return base
  return base ? `${base}\nPromo code: ${couponCode}` : `Promo code: ${couponCode}`
}

export async function createOrder(payload) {
  const items = Array.isArray(payload.items) ? payload.items : []
  if (!items.length) throw new ApiError(400, 'At least one order item is required')

  for (const item of items) {
    if (!item.name?.trim() && !item.productId && !item.dealId) {
      throw new ApiError(400, 'Each item must have a name or product/deal id')
    }
  }

  const source = payload.source || 'admin'
  // Website orders always start unreceived; admin must receive/confirm them.
  const status = source === 'website' ? 'pending' : payload.status || 'pending'
  if (!VALID_STATUSES.includes(status)) {
    throw new ApiError(400, 'Invalid order status')
  }

  if (source === 'website') {
    const { withOpenState } = await import('../utils/branchHours.js')
    let branch = payload.branchId ? await catalog.findBranchById(payload.branchId) : null
    if (!branch) {
      const active = await catalog.findActiveBranches()
      branch = active.find((b) => b.isPrimary) || active[0] || null
    }
    if (branch) {
      const state = withOpenState(branch)
      if (!state.isOpen) {
        throw new ApiError(403, state.closedMessage || 'Restaurant is closed')
      }
    }
  }

  const trustClientPrices = source === 'admin'
  const quote = await quoteCart({
    items,
    couponCode: payload.couponCode || null,
    trustClientPrices,
    deliveryType: payload.deliveryType || 'delivery',
    shippingMethodId: payload.shippingMethodId || null,
    deliveryAreaId: payload.deliveryAreaId || null,
  })

  const connection = await pool.getConnection()
  try {
    await connection.beginTransaction()

    const customer = await resolveCustomer(connection, payload)
    const orderId = await allocateOrderId(payload.id)
    const normalizedItems = buildOrderItems(
      orderId,
      quote.lines.map((l) => ({
        productId: l.productId,
        name: l.name,
        qty: l.qty,
        price: l.price,
      }))
    )

    await insertOrder(
      connection,
      {
        id: orderId,
        customerId: customer.id || null,
        customerName: customer.name,
        customerEmail: customer.email || null,
        customerPhone: customer.phone || null,
        status,
        subtotal: quote.subtotal,
        offerDiscount: quote.offerDiscount,
        couponDiscount: quote.couponDiscount,
        couponCode: quote.couponCode,
        taxAmount: quote.taxAmount,
        total: quote.total,
        notes: appendPromoNote(payload.notes, quote.couponCode),
        source,
        branchId: payload.branchId || null,
        deliveryType: payload.deliveryType || null,
        shippingFee: quote.shippingFee || 0,
        createdAt: payload.createdAt || new Date(),
      },
      normalizedItems
    )

    if (quote.appliedCoupon?.id) {
      // Same DB transaction as the order — only sticks if checkout commits successfully
      await catalog.incrementCouponUsedCount(quote.appliedCoupon.id, connection)
    }

    if (customer.id) {
      await refreshCustomerStats(connection, customer.id)
    }
    await connection.commit()

    return findOrderById(orderId)
  } catch (err) {
    await connection.rollback()
    throw err
  } finally {
    connection.release()
  }
}

export async function updateOrderStatus(id, status, rejectionReason) {
  if (!VALID_STATUSES.includes(status)) {
    throw new ApiError(400, 'Invalid order status')
  }

  if (['rejected', 'cancelled'].includes(status) && !rejectionReason?.trim()) {
    throw new ApiError(400, 'Rejection reason is required')
  }

  const existing = await findOrderById(id)
  if (!existing) throw new ApiError(404, 'Order not found')

  const order = await updateOrderStatusRecord(id, status, rejectionReason)

  if (existing.customerId) {
    const connection = await pool.getConnection()
    try {
      await refreshCustomerStats(connection, existing.customerId)
    } finally {
      connection.release()
    }
  }

  return order
}

export async function removeOrder(id, actor = null) {
  const existing = await findOrderById(id)
  if (!existing) throw new ApiError(404, 'Order not found')

  // Delivered (sales) orders: only sales.delete (admin by default; grantable via Roles).
  // Do not treat orders.manage as enough — that would open sales delete to all cashiers.
  if (existing.status === 'delivered') {
    if (!actorHasExactPermission(actor, 'sales.delete')) {
      throw new ApiError(403, 'You do not have permission to delete delivered sales orders')
    }
  }

  const customerId = existing.customerId
  await deleteOrderRecord(id)

  if (customerId) {
    const connection = await pool.getConnection()
    try {
      await refreshCustomerStats(connection, customerId)
    } finally {
      connection.release()
    }
  }

  return { id }
}
