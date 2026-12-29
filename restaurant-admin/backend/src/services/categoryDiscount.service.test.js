import { strict as assert } from 'node:assert'
import { test } from 'node:test'
import pool from '../config/database.js'
import { applyWebsiteCategoryDiscounts } from './categoryDiscount.service.js'
import { getPublicDeals, getPublicMenu } from './catalog.service.js'
import { quoteCart } from './pricing.service.js'
import { priceProductForChannel } from './productChannels.js'

const now = new Date('2026-12-09T12:00:00Z')
const categories = [{ id: 'pizza', name: 'Pizza' }, { id: 'drinks', name: 'Drinks' }]
const product = { id: 'p1', categoryId: 'pizza', price: 100, discountedPrice: null }
const discount = {
  active: true, channel: 'website', branchId: null, category: 'Pizza',
  type: 'percentage', value: 10,
}

test('applies the newest eligible website discount only to matching categories and branches', () => {
  const discounts = [
    { ...discount, channel: 'pos', value: 90 },
    { ...discount, branchId: 'other', value: 80 },
    { ...discount, startDate: '2026-12-10T00:00:00Z', value: 70 },
    { ...discount, endDate: '2026-12-08T00:00:00Z', value: 60 },
    { ...discount, active: false, value: 50 },
    { ...discount, category: ' drinks, PIZZA ', value: 20 },
    { ...discount, value: 30 },
  ]
  const result = applyWebsiteCategoryDiscounts(
    [product, { ...product, id: 'other', categoryId: 'unknown' }],
    { categories, discounts }, 'branch', now,
  )
  assert.equal(result[0].discountedPrice, 80)
  assert.equal(result[1].discountedPrice, null)
  assert.equal(product.discountedPrice, null)
})

test('preserves product and variation discounts, and handles all categories and free items', () => {
  const products = [
    { ...product, discountedPrice: 95, variations: [{ id: 's', price: 80, discountedPrice: null }] },
    { ...product, variations: [
      { id: 's', price: 80, discountedPrice: 75 },
      { id: 'l', price: 150, discountedPrice: null },
    ] },
  ]
  const result = applyWebsiteCategoryDiscounts(products, {
    categories, discounts: [{ ...discount, channel: 'all', category: 'All', type: 'fixed', value: 200 }],
  }, 'branch', now)
  assert.equal(result[0].discountedPrice, 95)
  assert.equal(result[0].variations[0].discountedPrice, null)
  assert.equal(result[1].discountedPrice, 0)
  assert.equal(result[1].variations[0].discountedPrice, 75)
  assert.equal(result[1].variations[1].discountedPrice, 0)
})

test('a channel override keeps the product-selected eligible discount', () => {
  const priced = priceProductForChannel({
    ...product, discountedPrice: 90, channelSettings: { website: { price: 200 } },
  }, 'website')
  const [result] = applyWebsiteCategoryDiscounts([priced], {
    categories, discounts: [{ ...discount, value: 20 }, discount],
  }, 'branch', now)
  assert.equal(result.discountedPrice, 180)
})

test('website menu and checkout use the same category price, including variations', async (t) => {
  t.mock.method(pool, 'query', async (sql, params = {}) => {
    if (sql.includes('FROM products p')) return [[{
      id: 'p1', name: 'Pizza', category_id: 'pizza', price: 100, stock: -1,
      status: 'active', variations: '[{"id":"large","name":"Large","price":150}]',
    }]]
    if (sql.includes('FROM categories c')) return [[{ id: 'pizza', name: 'Pizza' }]]
    if (sql.includes('FROM discounts')) {
      assert.equal(params.branchId, 'branch')
      return [[{
        id: 'new', name: 'Sale', active: 1, channel: 'website', category: 'Pizza',
        type: 'percentage', value: 20, branch_id: 'branch',
      }]]
    }
    if (sql.includes('FROM product_addons') || sql.includes('FROM addons') ||
        sql.includes('FROM product_meals') ||
        sql.includes('FROM drinks') || sql.includes('FROM tax_codes') ||
        sql.includes('FROM offers') || sql.includes('FROM deals') ||
        sql.includes('FROM shipping_methods') || sql.includes('FROM delivery_charge_settings')) return [[]]
    throw new Error(`Unexpected query: ${sql}`)
  })

  const menu = await getPublicMenu({ branchId: 'branch' })
  assert.equal(menu.products[0].discountedPrice, 80)
  assert.equal(menu.products[0].variations[0].discountedPrice, 120)
  const quote = await quoteCart({
    items: [{ productId: 'p1', variationId: 'large', qty: 2 }],
    branchId: 'branch',
    deliveryType: 'pickup',
  })
  assert.equal(quote.lines[0].price, 120)
  assert.equal(quote.subtotal, 240)
})

test('website-only prices and channel visibility are enforced in menu and checkout', async (t) => {
    t.mock.method(pool, 'query', async (sql) => {
      if (sql.includes('FROM products p')) return [[
        {
          id: 'p1', name: 'Pizza', category_id: 'pizza', price: 100, stock: -1, status: 'active',
          channel_settings: JSON.stringify({ website: { enabled: true, price: 200 } }),
          variations: JSON.stringify([{ id: 'large', name: 'Large', price: 150, channelPrices: { website: 300 } }]),
        },
        {
          id: 'p2', name: 'Foodpanda only', price: 100, stock: -1, status: 'active',
          channel_settings: JSON.stringify({ website: { enabled: false }, pos: { enabled: false }, foodpanda: { enabled: true } }),
        },
      ]]
      if (sql.includes('FROM categories c')) return [[{ id: 'pizza', name: 'Pizza' }]]
      if (sql.includes('FROM discounts')) return [[{
        id: 'sale', active: 1, channel: 'website', category: 'Pizza', type: 'percentage', value: 10,
      }]]
      if (sql.includes('FROM product_addons') || sql.includes('FROM addons') ||
          sql.includes('FROM product_meals') || sql.includes('FROM drinks') ||
          sql.includes('FROM tax_codes') || sql.includes('FROM offers') ||
          sql.includes('FROM deals') || sql.includes('FROM shipping_methods') ||
          sql.includes('FROM delivery_charge_settings')) return [[]]
      throw new Error(`Unexpected query: ${sql}`)
    })

    const menu = await getPublicMenu({ branchId: 'branch' })
    assert.deepEqual(menu.products.map((item) => item.id), ['p1'])
    assert.equal(menu.products[0].price, 200)
    assert.equal(menu.products[0].discountedPrice, 180)
    assert.equal(menu.products[0].variations[0].discountedPrice, 270)
    assert.equal('channelSettings' in menu.products[0], false)
    assert.equal('channelPrices' in menu.products[0].variations[0], false)
    const quote = await quoteCart({
      items: [{ productId: 'p1', variationId: 'large', qty: 1 }], branchId: 'branch', deliveryType: 'pickup',
    })
    assert.equal(quote.lines[0].price, 270)
    await assert.rejects(quoteCart({ items: [{ productId: 'p2', qty: 1 }], branchId: 'branch' }), /not available on the website/)
    await assert.rejects(quoteCart({
      items: [{ productId: 'p2', qty: 1, price: 100 }], trustClientPrices: true, productChannel: 'pos',
    }), /not available for pos/)
    const foodpanda = await quoteCart({
      items: [{ productId: 'p2', qty: 1, price: 125 }], trustClientPrices: true, productChannel: 'foodpanda',
    })
    assert.equal(foodpanda.lines[0].price, 125)
})

test('deals containing website-disabled products cannot be listed or quoted', async (t) => {
  t.mock.method(pool, 'query', async (sql) => {
    if (sql.includes('FROM products p')) return [[{
      id: 'p1', name: 'Foodpanda product', price: 100, status: 'active', stock: -1,
      channel_settings: JSON.stringify({ website: { enabled: false } }),
    }]]
    if (sql.includes('FROM deal_items')) return [[{ id: 'di1', deal_id: 'd1', product_id: 'p1', name: 'Foodpanda product' }]]
    if (sql.includes('FROM deals d')) return [[{ id: 'd1', title: 'Deal', active: 1, price: 150 }]]
    if (sql.includes('FROM product_addons') || sql.includes('FROM addons') ||
        sql.includes('FROM product_meals') || sql.includes('FROM categories c') ||
        sql.includes('FROM discounts') || sql.includes('FROM offers') ||
        sql.includes('FROM shipping_methods') || sql.includes('FROM delivery_charge_settings')) return [[]]
    throw new Error(`Unexpected query: ${sql}`)
  })
  assert.deepEqual(await getPublicDeals({ branchId: 'branch' }), [])
  await assert.rejects(quoteCart({ items: [{ dealId: 'd1', qty: 1 }], branchId: 'branch' }), /Deal contains a product not available/)
})
