import crypto from 'crypto'
import pool from '../config/database.js'
import { mapOrder } from '../utils/mappers.js'

const UPCOMING_STATUSES = ['pending', 'received', 'confirmed', 'preparing', 'on_the_way']
const REJECTED_STATUSES = ['rejected', 'cancelled']
const DELIVERED_STATUSES = ['delivered']

export async function findOrderItems(orderIds) {
  if (!orderIds.length) return new Map()
  const [rows] = await pool.query(
    'SELECT * FROM order_items WHERE order_id IN (:orderIds) ORDER BY created_at ASC',
    { orderIds }
  )
  const map = new Map()
  for (const row of rows) {
    if (!map.has(row.order_id)) map.set(row.order_id, [])
    map.get(row.order_id).push(row)
  }
  return map
}

const RIDER_NAME = '(SELECT name FROM users WHERE id = orders.rider_id) AS rider_name'

async function attachItems(orders) {
  const itemsMap = await findOrderItems(orders.map((o) => o.id))
  return orders.map((row) => mapOrder(row, itemsMap.get(row.id) ?? []))
}

function buildStatusFilter(status, group) {
  if (status) {
    const list = String(status).split(',').map((s) => s.trim()).filter(Boolean)
    if (list.length) return { clause: 'status IN (:statuses)', params: { statuses: list } }
  }
  if (group === 'upcoming') {
    return { clause: 'status IN (:statuses)', params: { statuses: UPCOMING_STATUSES } }
  }
  if (group === 'rejected') {
    return { clause: 'status IN (:statuses)', params: { statuses: REJECTED_STATUSES } }
  }
  if (group === 'sales' || group === 'delivered') {
    return { clause: 'status IN (:statuses)', params: { statuses: DELIVERED_STATUSES } }
  }
  if (group === 'walkin' || group === 'pos') {
    return {
      clause: `(customer_id IS NULL OR notes LIKE '%Source: POS%')`,
      params: {},
    }
  }
  return { clause: '1=1', params: {} }
}

export async function findAllOrders(filters = {}) {
  const { clause, params } = buildStatusFilter(filters.status, filters.group)
  let sql = `SELECT *, ${RIDER_NAME} FROM orders WHERE ${clause}`
  const queryParams = { ...params }
  if (filters.branchId) {
    sql += ' AND branch_id = :branchId'
    queryParams.branchId = filters.branchId
  }
  if (filters.channel) {
    sql += ' AND channel = :channel'
    queryParams.channel = filters.channel
  }
  if (filters.from) {
    sql += ' AND created_at >= :from'
    queryParams.from = filters.from
  }
  if (filters.to) {
    sql += ' AND created_at < :to'
    queryParams.to = filters.to
  }
  sql += ' ORDER BY created_at DESC'
  const [rows] = await pool.query(sql, queryParams)
  return attachItems(rows)
}

export async function findOrderById(id) {
  const key = String(id || '')
    .trim()
    .replace(/^#/, '')
  if (!key) return null
  const [rows] = await pool.query(
    `SELECT *, ${RIDER_NAME} FROM orders
     WHERE id = :id
        OR UPPER(id) = UPPER(:id)
        OR UPPER(id) LIKE CONCAT('%_', UPPER(:id))
     LIMIT 1`,
    { id: key }
  )
  if (!rows[0]) return null
  const itemsMap = await findOrderItems([rows[0].id])
  return mapOrder(rows[0], itemsMap.get(rows[0].id) ?? [])
}

export async function insertOrder(connection, order, items) {
  await connection.query(
    `INSERT INTO orders (
      id, customer_id, customer_name, customer_email, customer_phone,
      status, token_number, subtotal, offer_discount, coupon_discount, coupon_code, tax_amount, total,
      notes, source, branch_id, delivery_type, channel, shipping_fee, created_at
    ) VALUES (
      :id, :customerId, :customerName, :customerEmail, :customerPhone,
      :status, :tokenNumber, :subtotal, :offerDiscount, :couponDiscount, :couponCode, :taxAmount, :total,
      :notes, :source, :branchId, :deliveryType, :channel, :shippingFee, :createdAt
    )`,
    order
  )

  for (const item of items) {
    await connection.query(
      `INSERT INTO order_items (id, order_id, product_id, name, qty, price, addons_snapshot, meal_snapshot, deal_snapshot, cost_price, cost_captured)
       VALUES (:id, :orderId, :productId, :name, :qty, :price, :addonsSnapshot, :mealSnapshot, :dealSnapshot, :costPrice, :costCaptured)`,
      item
    )
  }
}

export async function updateOrderStatusRecord(id, status, rejectionReason = null) {
  const storeReason = ['rejected', 'cancelled'].includes(status)
  await pool.query(
    `UPDATE orders
     SET status = :status, rejection_reason = :rejectionReason
     WHERE id = :id`,
    {
      id,
      status,
      rejectionReason: storeReason ? rejectionReason?.trim() || null : null,
    }
  )
  return findOrderById(id)
}

export async function updateOrderBranchRecord(id, branchId, notes = undefined) {
  if (notes !== undefined) {
    await pool.query(
      `UPDATE orders SET branch_id = :branchId, notes = :notes WHERE id = :id`,
      { id, branchId, notes },
    )
  } else {
    await pool.query(`UPDATE orders SET branch_id = :branchId WHERE id = :id`, {
      id,
      branchId,
    })
  }
  return findOrderById(id)
}

export async function insertOrderBranchTransfer(row, connection = pool) {
  await connection.query(
    `INSERT INTO order_branch_transfers (
       id, order_id, from_branch_id, to_branch_id,
       transferred_by, transferred_by_name, note, created_at
     ) VALUES (
       :id, :orderId, :fromBranchId, :toBranchId,
       :transferredBy, :transferredByName, :note, :createdAt
     )`,
    row,
  )
}

export async function deleteOrderRecord(id) {
  const [result] = await pool.query('DELETE FROM orders WHERE id = :id', { id })
  return result.affectedRows > 0
}

export function calcTotal(items) {
  return items.reduce((sum, item) => sum + item.qty * item.price, 0)
}

export function buildOrderItems(orderId, items) {
  return items.map((item) => ({
    id: crypto.randomUUID(),
    orderId,
    productId: item.productId ?? null,
    name: item.name,
    qty: Number(item.qty) || 1,
    price: Number(item.price) || 0,
    addonsSnapshot: item.addons == null ? null : JSON.stringify(item.addons),
    mealSnapshot: item.meals == null ? null : JSON.stringify(item.meals),
    dealSnapshot: item.dealItems?.length ? JSON.stringify(item.dealItems) : null,
    costPrice: item.costPrice ?? null,
    costCaptured: item.costCaptured ? 1 : 0,
  }))
}

export { UPCOMING_STATUSES, REJECTED_STATUSES }

const RIDE_SELECT = `SELECT o.*, u.name AS rider_name FROM orders o
  JOIN users u ON u.id = o.rider_id`

/** Orders assigned to a rider (all riders when riderId is null). */
export async function findRides(riderId = null) {
  const [rows] = await pool.query(
    `${RIDE_SELECT} WHERE o.status NOT IN ('rejected', 'cancelled')
     ${riderId ? 'AND o.rider_id = :riderId' : ''} ORDER BY o.created_at DESC`,
    { riderId },
  )
  return attachItems(rows)
}

export async function findRiders() {
  const [rows] = await pool.query(
    `SELECT id, name, email FROM users WHERE role_id = 'role_rider' AND status = 'active' ORDER BY name`,
  )
  return rows
}

export async function setOrderRider(id, riderId) {
  await pool.query('UPDATE orders SET rider_id = :riderId WHERE id = :id', { id, riderId })
}

/** Active rider with the fewest orders on the road, then the fewest open orders. */
export async function findAvailableRider() {
  const [rows] = await pool.query(
    `SELECT u.id, u.name,
       (SELECT COUNT(*) FROM orders o WHERE o.rider_id = u.id AND o.status = 'on_the_way') AS on_road,
       (SELECT COUNT(*) FROM orders o WHERE o.rider_id = u.id
          AND o.status IN ('pending', 'received', 'confirmed', 'preparing', 'on_the_way')) AS open_count
     FROM users u WHERE u.role_id = 'role_rider' AND u.status = 'active'
     ORDER BY on_road, open_count, u.name LIMIT 1`,
  )
  return rows[0] || null
}
