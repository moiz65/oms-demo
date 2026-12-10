import { strict as assert } from 'node:assert'
import { test } from 'node:test'
import pool from '../config/database.js'
import { getPublicOrder } from './tracking.service.js'

test('public tracking returns the stored delivery fee, including zero', async (t) => {
  let shippingFee = '150.50'
  t.mock.method(pool, 'query', async (sql) => {
    if (sql.includes('FROM orders')) {
      return [[{ id: 'TEST', status: 'pending', total: '650.50', shipping_fee: shippingFee }]]
    }
    if (sql.includes('FROM order_items')) return [[]]
    if (sql.includes('FROM tracking_settings')) return [[]]
    throw new Error(`Unexpected query: ${sql}`)
  })

  assert.equal((await getPublicOrder('TEST')).shippingFee, 150.5)
  shippingFee = '0.00'
  assert.equal((await getPublicOrder('TEST')).shippingFee, 0)
})

test('public tracking exposes snapshot add-ons and legacy note add-ons per item', async (t) => {
  t.mock.method(pool, 'query', async (sql) => {
    if (sql.includes('FROM orders')) {
      return [[{
        id: 'TEST', status: 'pending', notes: 'Burger extras: Old Cheese\nPizza addons: Olives (Rs 25), Sauce',
      }]]
    }
    if (sql.includes('FROM order_items')) return [[
      { order_id: 'TEST', name: 'Burger', qty: 1, price: 100, addons_snapshot: '[{"name":"Cheese","price":20}]' },
      { order_id: 'TEST', name: 'Burger', qty: 1, price: 80, addons_snapshot: '[]' },
      { order_id: 'TEST', name: 'Pizza', qty: 1, price: 200, addons_snapshot: null },
    ]]
    if (sql.includes('FROM tracking_settings')) return [[]]
    throw new Error(`Unexpected query: ${sql}`)
  })

  const order = await getPublicOrder('TEST')
  assert.deepEqual(order.items.map((item) => item.addons), [['Cheese'], [], ['Olives', 'Sauce']])
})
