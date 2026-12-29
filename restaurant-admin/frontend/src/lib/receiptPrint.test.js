import { strict as assert } from 'node:assert'
import { test } from 'node:test'
import { getItemAddons, parseOrderNotes } from './orderNotes.js'
import { buildKotHtml, buildReceiptHtml, buildSlipData, printHtmlInIframe } from './receiptPrint.js'

test('uses each item snapshot for details and both printed copies', () => {
  const order = {
    notes: 'Burger addons: Old Cheese\nBurger note: No onions',
    items: [
      { name: 'Burger', qty: 2, price: 150, addons: [{ name: 'Cheese & Sauce', price: 50 }] },
      { name: 'Burger', qty: 1, price: 100, addons: [] },
    ],
    total: 400,
  }
  const parsed = parseOrderNotes(order.notes)
  assert.deepEqual(getItemAddons(order.items[0], parsed), [{ name: 'Cheese & Sauce', price: 50 }])
  assert.deepEqual(getItemAddons(order.items[1], parsed), [])

  const slip = buildSlipData(order)
  assert.equal(slip.items[0].addons, 'Cheese & Sauce (Rs 50)')
  assert.equal(slip.items[1].addons, '')
  assert.equal(slip.subtotal, 400)
  for (const html of [buildReceiptHtml(slip), buildKotHtml(slip)]) {
    assert.match(html, /Cheese &amp; Sauce \(Rs 50\)/)
    assert.doesNotMatch(html, /Old Cheese/)
    assert.match(html, /No onions/)
  }
})

test('customer copy shows unit price beside the quantity-multiplied amount', () => {
  const slip = buildSlipData({
    items: [{ name: 'Zinger', qty: 3, price: 450 }],
    total: 1350,
  })
  const html = buildReceiptHtml(slip)
  assert.match(html, /<th class="num">Rate \(Rs\)<\/th><th class="num">Amt \(Rs\)<\/th>/)
  assert.match(html, /<td class="num">450<\/td>\s*<td class="num">1,350<\/td>/)
  assert.doesNotMatch(buildKotHtml(slip), /Unit Price/)
})

test('prints burgers and fries before drinks and preserves order within groups', () => {
  const slip = buildSlipData({
    items: [
      { name: 'Pepsi', qty: 1, price: 120 },
      { name: 'Zinger Burger', qty: 1, price: 450 },
      { name: 'Fries', qty: 2, price: 180 },
      { name: 'Coke', qty: 1, price: 120 },
    ],
  })

  assert.deepEqual(slip.items.map((item) => item.name), [
    'Zinger Burger',
    'Fries',
    'Pepsi',
    'Coke',
  ])
})

test('prints Make it Meal selections on customer and KOT copies', () => {
  const order = {
    items: [
      {
        name: 'Beef Burger', qty: 1, price: 250, addons: null,
        meals: [{ name: 'Coke', price: 60 }, { name: 'Fries', price: 0 }],
      },
    ],
    total: 250,
  }
  const slip = buildSlipData(order)
  assert.equal(slip.items[0].meals, 'Coke, Fries')
  for (const html of [buildReceiptHtml(slip), buildKotHtml(slip)]) {
    assert.match(html, /Make it Meal: Coke, Fries/)
  }
})

test('prints deal components on customer and KOT copies', () => {
  const order = {
    items: [
      {
        name: 'Family Deal', qty: 1, price: 999,
        dealItems: [{ name: 'Zinger Burger', qty: 2 }, { name: 'Pepsi', qty: 1 }],
      },
    ],
    total: 999,
  }
  const slip = buildSlipData(order)
  assert.deepEqual(slip.items[0].dealItems, [{ name: 'Zinger Burger', qty: 2 }, { name: 'Pepsi', qty: 1 }])
  for (const html of [buildReceiptHtml(slip), buildKotHtml(slip)]) {
    assert.match(html, /Deal includes:/)
    assert.match(html, /2 x Zinger Burger/)
    assert.match(html, /1 x Pepsi/)
  }
})

test('uses legacy notes when no snapshot exists and preserves free add-ons', () => {
  const notes = 'Pizza addons: Olives (Rs 25), Free sauce'
  const parsed = parseOrderNotes(notes)
  const item = { name: 'Pizza', qty: 1, price: 125, addons: null }
  assert.deepEqual(getItemAddons(item, parsed), [
    { name: 'Olives', price: 25 },
    { name: 'Free sauce', price: null },
  ])
  assert.deepEqual(getItemAddons({ ...item, addons: [{ name: 'Free sauce', price: 0 }] }, parsed), [
    { name: 'Free sauce', price: 0 },
  ])
  const slip = buildSlipData({ notes, items: [item] })
  for (const html of [buildReceiptHtml(slip), buildKotHtml(slip)]) {
    assert.match(html, /Olives \(Rs 25\), Free sauce/)
  }
})

test('prints a draft cart with its reserved token without requiring a punched order', () => {
  const cart = [
    { name: 'Burger (Large)', qty: 2, price: 250 },
    { name: 'Fries', qty: 1, price: 100 },
    { name: 'Shipping', qty: 1, price: 50 },
  ]
  const slip = buildSlipData({
    items: cart,
    tokenNumber: '7',
    customerName: 'Walk-in Customer',
    notes: 'Channel: Walk-in / POS\nInstructions: No salt',
  }, { includeAllItems: true })
  const html = buildKotHtml(slip)
  assert.match(html, /TOKEN # 0007/)
  assert.match(html, /kot-qty">2<\/td>\s*<td><div class="kot-name">Burger \(Large\)/)
  assert.match(html, /kot-qty">1<\/td>\s*<td><div class="kot-name">Fries/)
  assert.match(html, /kot-qty">1<\/td>\s*<td><div class="kot-name">Shipping/)
  assert.match(html, /No salt/)
  assert.doesNotMatch(html, /CUSTOMER COPY|Grand Total/)
  assert.equal(cart.length, 3)
})

test('reports print failures and removes the iframe', async () => {
  const originalDocument = globalThis.document
  let removed = false
  const iframe = {
    setAttribute() {},
    style: {},
    remove() { removed = true },
    contentWindow: {
      document: { open() {}, write() {}, close() {}, images: [] },
      focus() {},
      print() { throw new Error('Printer unavailable') },
    },
  }
  globalThis.document = {
    createElement() { return iframe },
    body: { appendChild() {} },
  }
  try {
    await assert.rejects(printHtmlInIframe('<div>KOT</div>'), /Printer unavailable/)
    assert.equal(removed, true)
  } finally {
    globalThis.document = originalDocument
  }
})
