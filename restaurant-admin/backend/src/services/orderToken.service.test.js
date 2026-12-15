import { strict as assert } from 'node:assert'
import { test } from 'node:test'
import pool from '../config/database.js'
import { allocateTokenNumber, claimOrderToken, reserveOrderToken } from './orderToken.service.js'

test('reserving a token commits the number and reservation together', async (t) => {
  const calls = []
  let inserted
  const connection = {
    async beginTransaction() { calls.push('begin') },
    async commit() { calls.push('commit') },
    async rollback() { calls.push('rollback') },
    release() { calls.push('release') },
    async query(sql, params) {
      if (sql.includes('INSERT INTO order_token_counters')) return [{}]
      if (sql.includes('SELECT last_number FROM order_token_counters')) return [[{ last_number: 4 }]]
      if (sql.includes('UNION ALL')) return [[]]
      if (sql.includes('FROM orders')) return [[{ last_number: 3 }]]
      if (sql.includes('UPDATE order_token_counters')) return [{}]
      if (sql.includes('INSERT INTO order_token_reservations')) {
        inserted = params
        return [{}]
      }
      throw new Error(`Unexpected query: ${sql}`)
    },
  }
  t.mock.method(pool, 'query', async () => [[{ id: 'a', name: 'Branch' }]])
  t.mock.method(pool, 'getConnection', async () => connection)
  const result = await reserveOrderToken('a')
  assert.equal(result.tokenNumber, '5')
  assert.equal(inserted.id, result.id)
  assert.equal(inserted.trackId, result.trackId)
  assert.match(result.trackId, /^[A-Z2-9]{6}$/)
  assert.equal(inserted.branchId, 'a')
  assert.deepEqual(calls, ['begin', 'commit', 'release'])
})

test('reservation failures roll back the allocation', async (t) => {
  const calls = []
  const connection = {
    async beginTransaction() { calls.push('begin') },
    async commit() { calls.push('commit') },
    async rollback() { calls.push('rollback') },
    release() { calls.push('release') },
    async query() { throw new Error('Database unavailable') },
  }
  t.mock.method(pool, 'query', async () => [[{ id: 'a', name: 'Branch' }]])
  t.mock.method(pool, 'getConnection', async () => connection)
  await assert.rejects(reserveOrderToken('a'), /Database unavailable/)
  assert.deepEqual(calls, ['begin', 'rollback', 'release'])
})

test('allocation continues existing tokens and reserves numbers for each branch and business day', async () => {
  const counters = new Map()
  const connection = {
    async query(sql, params) {
      const key = `${params.branchKey}:${params.businessDate}`
      if (sql.includes('INSERT INTO order_token_counters')) {
        if (!counters.has(key)) counters.set(key, 0)
        return [{}]
      }
      if (sql.includes('SELECT last_number FROM order_token_counters')) {
        return [[{ last_number: counters.get(key) }]]
      }
      if (sql.includes('FROM orders')) return [[{ last_number: params.branchId === 'a' ? 5 : 0 }]]
      if (sql.includes('UPDATE order_token_counters')) {
        counters.set(key, params.next)
        return [{}]
      }
      throw new Error(`Unexpected query: ${sql}`)
    },
  }
  const options = { branchId: 'a', branch: null, createdAt: '2026-12-10T12:00:00Z' }
  assert.equal(await allocateTokenNumber(connection, options), '6')
  assert.equal(await allocateTokenNumber(connection, options), '7')
  assert.equal(await allocateTokenNumber(connection, { ...options, branchId: 'b' }), '1')
  assert.equal(await allocateTokenNumber(connection, { ...options, createdAt: '2026-12-11T12:00:00Z', branchId: 'b' }), '1')
})

test('a reservation can be claimed once and only for its own branch', async () => {
  const reservation = { branch_id: 'a', token_number: '7', order_id: null }
  const connection = {
    async query(sql, params) {
      if (sql.includes('SELECT branch_id')) return [[reservation]]
      if (sql.includes('UPDATE order_token_reservations')) {
        reservation.order_id = params.orderId
        return [{}]
      }
      throw new Error(`Unexpected query: ${sql}`)
    },
  }
  const id = '12345678-1234-1234-1234-123456789abc'
  await assert.rejects(claimOrderToken(connection, id, 'b', 'order-1'), /unavailable/)
  assert.equal(await claimOrderToken(connection, id, 'a', 'order-1'), '7')
  await assert.rejects(claimOrderToken(connection, id, 'a', 'order-2'), /unavailable/)
})
