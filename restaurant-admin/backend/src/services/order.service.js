import crypto from 'crypto'
import pool from '../config/database.js'
import { ApiError } from '../utils/response.js'
import {
  findAllOrders,
  findOrderById,
  insertOrder,
  updateOrderStatusRecord,
  insertOrderBranchTransfer,
  deleteOrderRecord,
  buildOrderItems,
  findRides,
  findAvailableRider,
  findRiders,
  setOrderRider,
} from '../models/order.model.js'
import { userHasPermission } from './rbac.service.js'
import {
  findCustomerById,
  findCustomerByEmail,
  insertCustomer,
  refreshCustomerStats,
} from '../models/customer.model.js'
import * as catalog from '../models/catalog.model.js'
import { quoteCart } from './pricing.service.js'
import { allocateTokenNumber, claimOrderToken, findReservedTrackId } from './orderToken.service.js'
import { captureOrderCosts } from './profit.service.js'
import { sendOrderStatusEmail } from './orderNotification.service.js'
import { newOrderTrackId } from '../utils/ids.js'

const VALID_STATUSES = ['pending', 'received', 'confirmed', 'preparing', 'on_the_way', 'delivered', 'rejected', 'cancelled']
export const ORDER_CHANNELS = ['walk-in', 'on-call', 'foodpanda']

function normalizeChannel(value) {
  const key = String(value || '').trim().toLowerCase()
  return ORDER_CHANNELS.includes(key) ? key : null
}

async function notifyCustomerOfOrderStatus(order) {
  try {
    const result = await sendOrderStatusEmail(order)
    if (!result.sent) {
      console.warn(`[order-notifications] Not sent for order ${order.id}: ${result.reason}`)
    }
  } catch (err) {
    console.error(`[order-notifications] Failed to email order ${order.id}`, err)
  }
}

function refreshCustomerStatsInBackground(customerId) {
  pool
    .getConnection()
    .then(async (connection) => {
      try {
        await refreshCustomerStats(connection, customerId)
      } finally {
        connection.release()
      }
    })
    .catch((err) => {
      console.error(`[order] Failed to refresh stats for customer ${customerId}`, err)
    })
}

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
    channel: query.channel && query.channel !== 'all' ? String(query.channel) : null,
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
    if (item.selectedAddons != null && (
      !Array.isArray(item.selectedAddons) ||
      item.selectedAddons.some((addon) =>
        !addon || typeof addon.name !== 'string' || !addon.name.trim() ||
        addon.price == null || addon.price === '' ||
        !Number.isFinite(Number(addon.price)) || Number(addon.price) < 0
      )
    )) {
      throw new ApiError(400, 'Add-ons must have a name and a valid price')
    }
    if (item.selectedMeals != null && !Array.isArray(item.selectedMeals)) {
      throw new ApiError(400, 'Meals must be a list')
    }
  }

  const source = payload.source || 'admin'
  if (payload.tokenReservationId != null && source !== 'admin') {
    throw new ApiError(400, 'Token reservations are only available for POS orders')
  }
  if (source === 'admin' && normalizeChannel(payload.channel) === 'on-call') {
    if (!/^Address:\s*\S/m.test(payload.notes || '')) {
      throw new ApiError(400, 'Address is required for On call orders')
    }
  }
  // Live website checkouts start pending. POS/admin counter orders are received
  // straight into the kitchen (no manual "receive" step). Imports may set any status.
  const status =
    source === 'website' && !payload.importMode
      ? 'pending'
      : payload.status || (source === 'admin' ? 'received' : 'delivered')
  if (!VALID_STATUSES.includes(status)) {
    throw new ApiError(400, 'Invalid order status')
  }

  if (source === 'website' && !payload.importMode) {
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
  const deliveryType = payload.deliveryType || 'delivery'
  // Import/bulk only: never invent catalog delivery fees (was adding ₹100 when blank).
  // POS/admin counter orders: jo shipping counter par enter ho wahi honi chahiye (catalog fee nahi).
  const hasManualShippingFee = payload.shippingFee !== undefined && payload.shippingFee !== ''
  const shippingFeeOverride =
    payload.shippingFeeOverride !== undefined
      ? payload.shippingFeeOverride
      : payload.importMode
        ? hasManualShippingFee
          ? Number(payload.shippingFee)
          : 0
        : source === 'admin' && hasManualShippingFee
          ? Number(payload.shippingFee)
          : undefined
  const quote = await quoteCart({
    items,
    couponCode: payload.couponCode || null,
    branchId: payload.branchId || null,
    trustClientPrices,
    productChannel: source === 'admin' && !payload.importMode
      ? normalizeChannel(payload.channel) === 'foodpanda' ? 'foodpanda' : 'pos'
      : null,
    deliveryType,
    shippingMethodId: payload.shippingMethodId || null,
    deliveryAreaId: payload.deliveryAreaId || null,
    shippingFeeOverride,
  })

  const tokenBranch = payload.branchId ? await catalog.findBranchById(payload.branchId) : null
  const connection = await pool.getConnection()
  try {
    await connection.beginTransaction()

    const customer = await resolveCustomer(connection, payload)
    const reservedTrackId = payload.tokenReservationId != null
      ? await findReservedTrackId(connection, payload.tokenReservationId, payload.branchId)
      : null
    const orderId = await allocateOrderId(reservedTrackId || payload.id)
    const orderToken = payload.tokenReservationId != null
      ? await claimOrderToken(connection, payload.tokenReservationId, payload.branchId, orderId)
      : await allocateTokenNumber(connection, {
          branchId: payload.branchId || null,
          branch: tokenBranch,
          createdAt: payload.createdAt,
        })
    
    const costs = await captureOrderCosts(connection, items, quote.lines, payload.notes, payload.importMode)
    const normalizedItems = buildOrderItems(
      orderId,
      quote.lines.map((l, index) => ({
        productId: l.productId,
        name: l.name,
        qty: l.qty,
        price: l.price,
        addons: Array.isArray(items[index].selectedAddons)
          ? items[index].selectedAddons.map((addon) => ({
              id: addon.id || null,
              name: addon.name.trim(),
              price: Number(addon.price),
            }))
          : null,
        meals: l.meals?.length ? l.meals : null,
        dealItems: Array.isArray(items[index].dealItems)
          ? items[index].dealItems
              .filter((d) => d && typeof d.name === 'string' && d.name.trim())
              .map((d) => ({ name: d.name.trim(), qty: Number(d.qty) || 1 }))
          : null,
        ...costs[index],
      }))
    )

    await insertOrder(
      connection,
      {
        id: orderId,
        tokenNumber: orderToken,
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
        channel: source === 'admin' ? normalizeChannel(payload.channel) || 'walk-in' : null,
        shippingFee: quote.shippingFee || 0,
        createdAt: payload.createdAt || new Date(),
      },
      normalizedItems
    )

    if (quote.appliedCoupon?.id) {
      // Same DB transaction as the order — only sticks if checkout commits successfully
      const couponUsage = await catalog.incrementCouponUsedCount(quote.appliedCoupon.id, connection)
      if (!couponUsage) throw new ApiError(400, 'Coupon usage limit reached')
    }

    if (customer.id) {
      await refreshCustomerStats(connection, customer.id)
    }
    await connection.commit()

    const createdOrder = await findOrderById(orderId)
    if (createdOrder && status !== 'pending') {
      await notifyCustomerOfOrderStatus(createdOrder)
    }
    return createdOrder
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

  let order = await updateOrderStatusRecord(id, status, rejectionReason)

  // Sending an order out without a rider hands it to the least busy available rider.
  if (status === 'on_the_way' && !existing.riderId) {
    const rider = await findAvailableRider()
    if (rider) {
      await setOrderRider(id, rider.id)
      order = { ...(await findOrderById(id)), riderName: rider.name }
    }
  }

  // Stats refresh and customer email run after the response so the status change returns immediately.
  if (existing.customerId) {
    refreshCustomerStatsInBackground(existing.customerId)
  }

  if (existing.status !== status && order) {
    void notifyCustomerOfOrderStatus(order)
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

function actorCanAccessBranch(actor, branchId) {
  if (!branchId) return true
  const assigned = Array.isArray(actor?.branchIds) ? actor.branchIds.filter(Boolean) : []
  const isHq = actor?.role === 'admin' || assigned.length === 0
  if (isHq) return true
  return assigned.includes(branchId)
}

/**
 * Move a pending order to another branch. Writes an audit row in order_branch_transfers.
 */
export async function transferOrder(id, body = {}, actor = null) {
  const toBranchId = String(body.branchId || body.toBranchId || '').trim()
  if (!toBranchId) throw new ApiError(400, 'Target branch is required')

  const note = String(body.note || '').trim().slice(0, 500) || null

  const existing = await findOrderById(id)
  if (!existing) throw new ApiError(404, 'Order not found')

  if (existing.status !== 'pending') {
    throw new ApiError(400, 'Only pending orders can be transferred')
  }

  const fromBranchId = existing.branchId || null
  if (fromBranchId && fromBranchId === toBranchId) {
    throw new ApiError(400, 'Order is already on this branch')
  }

  const toBranch = await catalog.findBranchById(toBranchId)
  if (!toBranch || toBranch.status === 'inactive') {
    throw new ApiError(404, 'Target branch not found or inactive')
  }

  if (!actorCanAccessBranch(actor, toBranchId)) {
    throw new ApiError(403, 'You do not have access to the target branch')
  }
  if (fromBranchId && !actorCanAccessBranch(actor, fromBranchId)) {
    throw new ApiError(403, 'You do not have access to the order’s current branch')
  }

  const fromBranch = fromBranchId ? await catalog.findBranchById(fromBranchId) : null
  const fromLabel = fromBranch?.name || fromBranchId || 'Unassigned'
  const toLabel = toBranch.name || toBranchId
  const stamp = new Date().toISOString().replace('T', ' ').slice(0, 19)
  const transferLine = `Transferred: ${fromLabel} → ${toLabel} at ${stamp}`
  const prevNotes = String(existing.notes || '').trim()
  const nextNotes = prevNotes ? `${prevNotes}\n${transferLine}` : transferLine

  const connection = await pool.getConnection()
  try {
    await connection.beginTransaction()
    await insertOrderBranchTransfer(
      {
        id: crypto.randomUUID(),
        orderId: existing.id,
        fromBranchId,
        toBranchId,
        transferredBy: actor?.id || null,
        transferredByName: actor?.email || actor?.name || null,
        note,
        createdAt: new Date(),
      },
      connection,
    )
    await connection.query(
      `UPDATE orders SET branch_id = :branchId, notes = :notes WHERE id = :id`,
      { id: existing.id, branchId: toBranchId, notes: nextNotes },
    )
    await connection.commit()
  } catch (err) {
    await connection.rollback()
    throw err
  } finally {
    connection.release()
  }

  const order = await findOrderById(existing.id)
  return {
    order,
    transfer: {
      fromBranchId,
      toBranchId,
      fromBranchName: fromLabel,
      toBranchName: toLabel,
    },
  }
}

export async function listRiders() {
  return findRiders()
}

export async function listRides(user) {
  const seeAll = userHasPermission(user.permissions, 'orders.manage')
  return findRides(seeAll ? null : user.id)
}

export async function assignRider(id, riderId) {
  const order = await findOrderById(id)
  if (!order) throw new ApiError(404, 'Order not found')
  if (riderId && !(await findRiders()).some((r) => r.id === riderId)) {
    throw new ApiError(400, 'Rider not found')
  }
  await setOrderRider(order.id, riderId || null)
  return findOrderById(order.id)
}

/** Rider moves their own order forward: on the way, then delivered. */
export async function updateRideStatus(id, status, user) {
  if (!['on_the_way', 'delivered'].includes(status)) throw new ApiError(400, 'Invalid ride status')
  const order = await findOrderById(id)
  if (!order || order.riderId !== user.id) throw new ApiError(404, 'Ride not found')
  const from = { on_the_way: ['received', 'confirmed', 'preparing'], delivered: ['on_the_way'] }[status]
  if (!from.includes(order.status)) {
    throw new ApiError(400, status === 'on_the_way' ? 'Order is not ready for pickup yet' : 'Start the ride first')
  }
  return updateOrderStatus(order.id, status)
}
