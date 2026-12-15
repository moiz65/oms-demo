import { strict as assert } from 'node:assert'
import { test } from 'node:test'
import pool from '../config/database.js'
import { createProduct, updateProduct, withoutProductCost } from './catalog.service.js'
import { listProducts, updateProduct as updateProductController } from '../controllers/catalog.controller.js'

test('product and variation costs are stored, preserved and hidden from POS-only access', async (t) => {
  let row
  t.mock.method(pool, 'query', async (sql, params) => {
    if (sql.includes('INSERT INTO products') || sql.includes('UPDATE products')) {
      row = {
        id: params.id, name: params.name, price: params.price, cost_price: params.costPrice,
        variations: params.variations, stock: params.stock, status: params.status,
      }
      return [{ affectedRows: 1 }]
    }
    if (sql.includes('FROM products p')) return [row ? [row] : []]
    if (sql.includes('FROM product_addons')) return [[]]
    if (sql.includes('FROM product_meals')) return [[]]
    if (sql.startsWith('DELETE FROM product_addons')) return [{ affectedRows: 0 }]
    if (sql.startsWith('DELETE FROM product_meals')) return [{ affectedRows: 0 }]
    throw new Error(`Unexpected query: ${sql}`)
  })

  const created = await createProduct({
    id: 'p1', name: 'Pizza', price: 200, costPrice: 75.5, stock: -1,
    variations: [{ id: 'full', name: 'Full', price: 200, costPrice: 90 }],
  })
  assert.equal(created.costPrice, 75.5)
  assert.equal(created.variations[0].costPrice, 90)
  const updated = await updateProduct('p1', {
    variations: [{ id: 'var_1', name: 'Full', price: 220 }],
  })
  assert.equal(updated.costPrice, 75.5)
  assert.equal(updated.variations[0].costPrice, 90)
  assert.equal(updated.variations[0].id, 'full')
  await assert.rejects(updateProduct('p1', { costPrice: -1 }), /Cost price/)
  await assert.rejects(updateProduct('p1', { costPrice: ' ' }), /Cost price/)

  const publicProduct = withoutProductCost(updated)
  assert.equal('costPrice' in publicProduct, false)
  assert.equal('costPrice' in publicProduct.variations[0], false)

  async function responseFor(permissions) {
    let result
    let error
    const res = {
      status() { return this },
      json(body) { result = body },
    }
    await listProducts({ query: {}, authType: 'jwt', user: { permissions } }, res, (err) => { error = err })
    if (error) throw error
    return result.data.products[0]
  }
  assert.equal((await responseFor(['products.view'])).costPrice, 75.5)
  assert.equal('costPrice' in (await responseFor(['pos.view'])), false)

  let response
  let error
  await updateProductController(
    { authType: 'api_key', params: { id: 'p1' }, body: {} },
    { status() { return this }, json(body) { response = body } },
    (err) => { error = err },
  )
  if (error) throw error
  assert.equal('costPrice' in response.data.product, false)
  assert.equal('costPrice' in response.data.product.variations[0], false)
})
