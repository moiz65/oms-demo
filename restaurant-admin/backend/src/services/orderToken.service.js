import crypto from 'crypto'
import pool from '../config/database.js'
import * as catalog from '../models/catalog.model.js'
import { getBusinessDateForOrder, getShiftWindowForDate } from '../utils/branchHours.js'
import { newOrderTrackId } from '../utils/ids.js'
import { ApiError } from '../utils/response.js'

export async function allocateTokenNumber(connection, { branchId, branch, createdAt }) {
  const orderTime = createdAt ? new Date(createdAt) : new Date()
  const businessDate = getBusinessDateForOrder(orderTime, branch?.opensAt, branch?.closesAt)
  const { start, end } = getShiftWindowForDate(branch?.opensAt, branch?.closesAt, businessDate)
  const branchKey = branchId || ''
  await connection.query(
    `INSERT INTO order_token_counters (branch_key, business_date, last_number)
     VALUES (:branchKey, :businessDate, 0)
     ON DUPLICATE KEY UPDATE branch_key = VALUES(branch_key)`,
    { branchKey, businessDate },
  )
  const [[counter]] = await connection.query(
    `SELECT last_number FROM order_token_counters
     WHERE branch_key = :branchKey AND business_date = :businessDate FOR UPDATE`,
    { branchKey, businessDate },
  )
  const [[existing]] = await connection.query(
    `SELECT COALESCE(MAX(CAST(token_number AS UNSIGNED)), 0) AS last_number
     FROM orders WHERE created_at >= :start AND created_at < :end AND branch_id <=> :branchId`,
    { start, end, branchId: branchId || null },
  )
  const next = Math.max(Number(counter.last_number), Number(existing.last_number)) + 1
  await connection.query(
    `UPDATE order_token_counters SET last_number = :next
     WHERE branch_key = :branchKey AND business_date = :businessDate`,
    { next, branchKey, businessDate },
  )
  return String(next)
}

export async function reserveOrderToken(branchId) {
  if (typeof branchId !== 'string' || !branchId.trim()) {
    throw new ApiError(400, 'A branch is required to reserve a token')
  }
  const branch = await catalog.findBranchById(branchId)
  if (!branch) throw new ApiError(404, 'Branch not found')
  const connection = await pool.getConnection()
  try {
    await connection.beginTransaction()
    const tokenNumber = await allocateTokenNumber(connection, { branchId, branch })
    const trackId = await reserveTrackId(connection)
    const id = crypto.randomUUID()
    await connection.query(
      `INSERT INTO order_token_reservations (id, branch_id, token_number, track_id)
       VALUES (:id, :branchId, :tokenNumber, :trackId)`,
      { id, branchId, tokenNumber, trackId },
    )
    await connection.commit()
    return { id, tokenNumber, trackId, branchId }
  } catch (err) {
    await connection.rollback()
    throw err
  } finally {
    connection.release()
  }
}

/** Track code (order id) that is free in orders and not already reserved. */
async function reserveTrackId(connection) {
  for (let attempt = 0; attempt < 8; attempt++) {
    const trackId = newOrderTrackId(6)
    const [[taken]] = await connection.query(
      `SELECT 1 AS taken FROM orders WHERE id = :trackId
       UNION ALL
       SELECT 1 AS taken FROM order_token_reservations WHERE track_id = :trackId`,
      { trackId },
    )
    if (!taken) return trackId
  }
  return newOrderTrackId(8)
}

/** Returns the order id reserved for a POS cart, or null for reservations made before it existed. */
export async function findReservedTrackId(connection, reservationId, branchId) {
  if (typeof reservationId !== 'string' || !/^[0-9a-f-]{36}$/i.test(reservationId)) {
    throw new ApiError(400, 'Invalid token reservation')
  }
  const [[reservation]] = await connection.query(
    `SELECT branch_id, order_id, track_id FROM order_token_reservations
     WHERE id = :reservationId FOR UPDATE`,
    { reservationId },
  )
  if (!reservation || reservation.branch_id !== branchId || reservation.order_id) {
    throw new ApiError(400, 'Token reservation is unavailable for this order')
  }
  return reservation.track_id || null
}

export async function claimOrderToken(connection, reservationId, branchId, orderId) {
  if (typeof reservationId !== 'string' || !/^[0-9a-f-]{36}$/i.test(reservationId)) {
    throw new ApiError(400, 'Invalid token reservation')
  }
  const [[reservation]] = await connection.query(
    `SELECT branch_id, token_number, order_id FROM order_token_reservations
     WHERE id = :reservationId FOR UPDATE`,
    { reservationId },
  )
  if (!reservation || reservation.branch_id !== branchId || reservation.order_id) {
    throw new ApiError(400, 'Token reservation is unavailable for this order')
  }
  await connection.query(
    'UPDATE order_token_reservations SET order_id = :orderId WHERE id = :reservationId',
    { orderId, reservationId },
  )
  return reservation.token_number
}
