import { strict as assert } from 'node:assert'
import { test } from 'node:test'
import { buildOrderItems, insertOrder } from './order.model.js'
import { mapOrderItem } from '../utils/mappers.js'
import { createOrder } from '../services/order.service.js'

test('order item add-on prices survive storage and mapping without changing the item price', async () => {
  const addons = [{ id: 'a1', name: 'Cheese', price: 35.5 }]
  const items = buildOrderItems('order', [
    { name: 'Burger', qty: 2, price: 235.5, addons },
    { name: 'Legacy', qty: 1, price: 50 },
  ])
  const inserted = []
  await insertOrder({ query: async (_sql, params) => inserted.push(params) }, { id: 'order' }, items)

  assert.equal(inserted[1].price, 235.5)
  assert.deepEqual(mapOrderItem({ ...inserted[1], addons_snapshot: inserted[1].addonsSnapshot }).addons, addons)
  assert.equal(mapOrderItem({ ...inserted[2], addons_snapshot: inserted[2].addonsSnapshot }).addons, null)
  assert.deepEqual(mapOrderItem({ ...inserted[1], addons_snapshot: addons }).addons, addons)
})

test('order creation rejects add-ons whose price cannot be recorded', async () => {
  for (const addon of [{ name: 'Cheese', price: -1 }, { name: 'Cheese', price: 'bad' }, { name: '', price: 5 }]) {
    await assert.rejects(
      createOrder({ items: [{ name: 'Burger', selectedAddons: [addon] }] }),
      /Add-ons must have a name and a valid price/,
    )
  }
})

test('deal components survive storage and mapping for order-module prints', () => {
  const dealItems = [{ name: 'Zinger Burger', qty: 1 }, { name: 'Pepsi', qty: 2 }]
  const [item] = buildOrderItems('order', [{ name: 'Family Deal', qty: 1, price: 999, dealItems }])
  const [legacy] = buildOrderItems('order', [{ name: 'Burger', qty: 1, price: 100 }])

  assert.deepEqual(mapOrderItem({ ...item, deal_snapshot: item.dealSnapshot }).dealItems, dealItems)
  assert.equal(mapOrderItem({ ...legacy, deal_snapshot: legacy.dealSnapshot }).dealItems, null)
})
