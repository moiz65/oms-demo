import { strict as assert } from 'node:assert'
import { test } from 'node:test'
import { isDealEnabledForChannel, priceProductForChannel } from './channelProducts.js'
import { applyChannelDiscounts } from './discounts.js'

test('Foodpanda overrides and variations use POS discounts and preserve fallback prices', () => {
  const product = {
    price: 100, discountedPrice: 90, categoryId: 'pizza',
    channelSettings: { foodpanda: { price: 200 } },
    variations: [
      { id: 'large', price: 150, channelPrices: { foodpanda: 300 } },
      { id: 'small', price: 80 },
    ],
  }
  const priced = priceProductForChannel(product, 'foodpanda')
  const [result] = applyChannelDiscounts([priced], [{ id: 'pizza', name: 'Pizza' }], [
    { active: true, channel: 'pos', category: 'Pizza', type: 'percentage', value: 20 },
    { active: true, channel: 'pos', category: 'Pizza', type: 'percentage', value: 10 },
  ], 'pos')
  assert.equal(result.discountedPrice, 180)
  assert.equal(result.variations[0].discountedPrice, 270)
  assert.equal(result.variations[1].discountedPrice, 72)
  assert.equal(priceProductForChannel(product, 'pos').discountedPrice, 90)
})

test('deals containing channel-disabled products are hidden in that channel', () => {
  const products = new Map([['p1', { channelSettings: { foodpanda: { enabled: false } } }]])
  const deal = { items: [{ productId: 'p1' }] }
  assert.equal(isDealEnabledForChannel(deal, products, 'foodpanda'), false)
  assert.equal(isDealEnabledForChannel(deal, products, 'pos'), true)
})
