import { strict as assert } from 'node:assert'
import { test } from 'node:test'
import pool from '../config/database.js'
import { captureOrderCosts, summarizeProfit } from './profit.service.js'
import { getProfitAndLoss, getReportData } from './report.service.js'
import { quoteCart } from './pricing.service.js'
import { profitAndLoss } from '../controllers/report.controller.js'

test('captures sale-time product and variation costs, leaving uncosted extras unknown', async () => {
  const connection = {
    async query() {
      return [[
        { id: 'plain', name: 'Tea', cost_price: '20.00', variations: null },
        { id: 'pizza', name: 'Pizza', cost_price: '99.00', variations: '[{"id":"small","costPrice":35},{"id":"large","costPrice":55}]' },
      ]]
    },
  }
  const items = [
    { productId: 'plain', name: 'Tea' },
    { productId: 'pizza', variationId: 'small' },
    { productId: 'pizza' },
    { productId: 'plain', selectedAddons: [{ id: 'extra' }] },
    { name: 'Shipping' },
  ]
  const result = await captureOrderCosts(connection, items, items, 'Source: POS', false)
  assert.deepEqual(result.map((item) => item.costPrice), [20, 35, null, null, 0])
  assert.ok(result.every((item) => item.costCaptured))
  assert.deepEqual(await captureOrderCosts(connection, items, items, '', true), items.map(() => ({
    costPrice: null, costCaptured: false,
  })))
})

test('profit uses captured costs, estimates legacy costs, and never hides missing costs', () => {
  const orders = [
    { id: 'new', status: 'delivered', total: 200, notes: 'Source: POS' },
    { id: 'old', status: 'delivered', total: 100 },
    { id: 'pending', status: 'pending', total: 500 },
  ]
  const rows = [
    { order_id: 'new', product_id: 'p', qty: 2, cost_captured: 1, cost_price: '25', current_cost_price: '80' },
    { order_id: 'new', name: 'Shipping', qty: 1, cost_captured: 1, cost_price: '0' },
    { order_id: 'old', product_id: 'p', qty: 1, cost_captured: 0, current_product_id: 'p', current_cost_price: '30', current_variations: null },
  ]
  assert.deepEqual(summarizeProfit(orders, rows), {
    sales: 300, knownCost: 80, cost: 80, grossProfit: 220, unknownItems: 0, estimatedItems: 1,
  })
  rows.push({ order_id: 'new', product_id: 'deal:1', qty: 1, cost_captured: 1, cost_price: null })
  const incomplete = summarizeProfit(orders, rows)
  assert.equal(incomplete.cost, null)
  assert.equal(incomplete.grossProfit, null)
  assert.equal(incomplete.knownCost, 80)
  assert.equal(incomplete.unknownItems, 1)
  rows[2].current_variations = '[{"id":"large","costPrice":40}]'
  assert.equal(summarizeProfit(orders, rows).unknownItems, 2)
})

test('sales and P&L reports apply date, branch, cost and expenses consistently', async (t) => {
  const createdAt = new Date('2026-12-07T20:00:00.000Z')
  const order = {
    id: 'o1', branch_id: 'b1', status: 'delivered', total: '150', subtotal: '150',
    customer_name: 'Guest', created_at: createdAt, source: 'admin',
  }
  const item = { id: 'i1', order_id: 'o1', product_id: 'p1', name: 'Tea', qty: 2, price: '75' }
  const cost = { ...item, cost_captured: 1, cost_price: '20' }
  t.mock.method(pool, 'query', async (sql, params = {}) => {
    if (sql.includes('FROM branches')) return [[{ id: 'b1', name: 'Branch', status: 'active' }]]
    if (sql.includes('FROM orders')) {
      if (params.from) assert.ok(new Date(params.from) <= createdAt)
      return [[order]]
    }
    if (sql.includes('SELECT * FROM order_items')) return [[item]]
    if (sql.includes('FROM order_items i')) return [[cost]]
    if (sql.includes('FROM expenses e')) return [[{ amount: '10', expense_date: '2026-12-08' }]]
    throw new Error(`Unexpected query: ${sql}`)
  })
  const actor = { role: 'admin', branchIds: [] }
  const sales = await getReportData('sales', { dateFrom: '2026-12-08', dateTo: '2026-12-08', branchId: 'b1' }, actor)
  assert.equal(sales.summary.revenue, 150)
  assert.equal(sales.profit.cost, 40)
  assert.equal(sales.profit.grossProfit, 110)
  const pnl = await getProfitAndLoss({ from: '2026-12-08', to: '2026-12-08', branchId: 'b1' }, actor)
  assert.equal(pnl.kpis.grossProfit, 110)
  assert.equal(pnl.kpis.netProfit, 100)
  assert.equal(pnl.daily[0].date, '2026-12-08')
  assert.equal(pnl.daily[0].net, 100)
})

test('current business day uses each branch shift after midnight', async (t) => {
  t.mock.timers.enable({ apis: ['Date'], now: new Date('2026-12-08T19:30:00Z') })
  const branches = [
    { id: 'night', name: 'Night', status: 'active', opens_at: '18:00', closes_at: '02:00' },
    { id: 'day', name: 'Day', status: 'active', opens_at: '09:00', closes_at: '22:00' },
  ]
  const orders = [
    { id: 'n1', branch_id: 'night', status: 'delivered', total: 100, created_at: new Date('2026-12-08T16:00:00Z') },
    { id: 'n2', branch_id: 'night', status: 'delivered', total: 300, created_at: new Date('2026-12-08T22:00:00Z') },
    { id: 'd1', branch_id: 'day', status: 'delivered', total: 200, created_at: new Date('2026-12-08T17:00:00Z') },
    { id: 'd2', branch_id: 'day', status: 'delivered', total: 50, created_at: new Date('2026-12-08T19:15:00Z') },
  ]
  const items = orders.map((o) => ({
    id: `i-${o.id}`, order_id: o.id, product_id: 'p', name: 'Item', qty: 1, price: o.total,
    cost_captured: 1, cost_price: 10,
  }))
  t.mock.method(pool, 'query', async (sql, params = {}) => {
    if (sql.includes('FROM branches')) return [branches]
    if (sql.includes('FROM orders')) return [orders.filter((o) => !params.branchId || o.branch_id === params.branchId)]
    if (sql.includes('SELECT * FROM order_items')) return [items.filter((i) => params.orderIds.includes(i.order_id))]
    if (sql.includes('FROM order_items i')) return [items.filter((i) => params.ids.includes(i.order_id))]
    throw new Error(`Unexpected query: ${sql}`)
  })
  const actor = { role: 'admin', branchIds: [] }
  const all = await getReportData('sales', { currentBusinessDay: 'true' }, actor)
  assert.equal(all.currentBusinessDay, true)
  assert.equal(all.summary.deliveredOrders, 2)
  assert.equal(all.profit.sales, 150)
  assert.equal(all.profit.grossProfit, 130)
  const night = await getReportData('sales', { currentBusinessDay: 'true', branchId: 'night' }, actor)
  assert.equal(night.profit.sales, 100)
  await assert.rejects(getReportData('sales', { currentBusinessDay: 'true', dateFrom: '2026-12-08' }, actor), /without a date range/)
})

test('quotes the selected variation and rejects invalid variations without exposing cost', async (t) => {
  t.mock.method(pool, 'query', async (sql) => {
    if (sql.includes('FROM products p')) return [[{
      id: 'p1', name: 'Pizza', price: 100, cost_price: 40, stock: -1, status: 'active',
      variations: '[{"id":"large","name":"Large","price":150,"costPrice":60}]',
    }]]
    if (sql.includes('FROM product_addons')) return [[]]
    if (sql.includes('FROM product_meals')) return [[]]
    if (sql.includes('FROM discounts') || sql.includes('FROM categories c') ||
        sql.includes('FROM offers') || sql.includes('FROM deals') ||
        sql.includes('FROM shipping_methods') || sql.includes('FROM delivery_charge_settings')) return [[]]
    throw new Error(`Unexpected query: ${sql}`)
  })
  const quote = await quoteCart({
    items: [{ productId: 'p1', variationId: 'large', qty: 1 }],
    deliveryType: 'pickup',
  })
  assert.equal(quote.lines[0].name, 'Pizza (Large)')
  assert.equal(quote.lines[0].price, 150)
  assert.equal(JSON.stringify(quote).includes('costPrice'), false)
  await assert.rejects(quoteCart({
    items: [{ productId: 'p1', variationId: 'missing', qty: 1 }],
    deliveryType: 'pickup',
  }), /variation not found/)
})

test('public API keys cannot retrieve profit and loss', async () => {
  let error
  await profitAndLoss({ authType: 'api_key' }, {}, (err) => { error = err })
  assert.equal(error?.statusCode, 403)
})
