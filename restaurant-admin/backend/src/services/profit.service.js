import pool from '../config/database.js'

function variations(value) {
  if (!value) return []
  const parsed = typeof value === 'string' ? JSON.parse(value) : value
  return Array.isArray(parsed) ? parsed : []
}

function isPosAdjustment(item, notes) {
  return !item.productId && /source:\s*pos/i.test(String(notes || '')) &&
    (item.name === 'Shipping' || /^Card offer: /.test(item.name || ''))
}

export function costAtSale(item, product, notes) {
  if (isPosAdjustment(item, notes)) return 0
  if (!product || item.hasUncostedExtras ||
      (Array.isArray(item.selectedAddons) && item.selectedAddons.length) ||
      (Array.isArray(item.selectedMeals) && item.selectedMeals.length) ||
      Number(item.addonTotal) > 0 ||
      String(item.name || '').startsWith(`${product.name} + `)) return null
  const options = variations(product.variations)
  if (item.variationId) {
    const option = options.find((v) => v.id === item.variationId)
    if (!option || option.costPrice == null || option.costPrice === '') return null
    return Number(option.costPrice)
  }
  if (options.length) return null
  return product.cost_price == null ? null : Number(product.cost_price)
}

export async function captureOrderCosts(connection, items, pricedItems, notes, importMode) {
  if (importMode) return pricedItems.map(() => ({ costPrice: null, costCaptured: false }))
  const ids = [...new Set(pricedItems.map((item) => item.productId).filter(Boolean))]
  const [products] = ids.length
    ? await connection.query('SELECT id, name, cost_price, variations FROM products WHERE id IN (:ids)', { ids })
    : [[]]
  const byId = new Map(products.map((product) => [product.id, product]))
  return pricedItems.map((line, index) => ({
    costPrice: costAtSale({ ...items[index], productId: line.productId }, byId.get(line.productId), notes),
    costCaptured: true,
  }))
}

const money = (value) => Math.round(value * 100) / 100

export function summarizeProfit(orders, rows) {
  const itemsByOrder = new Map()
  for (const row of rows) {
    if (!itemsByOrder.has(row.order_id)) itemsByOrder.set(row.order_id, [])
    itemsByOrder.get(row.order_id).push(row)
  }
  let sales = 0
  let knownCost = 0
  let unknownItems = 0
  let estimatedItems = 0
  for (const order of orders) {
    if (String(order.status).toLowerCase() !== 'delivered') continue
    sales += Number(order.total) || 0
    const items = itemsByOrder.get(order.id) || []
    if (!items.length) unknownItems += 1
    for (const item of items) {
      const adjustment = isPosAdjustment({ productId: item.product_id, name: item.name }, order.notes)
      let cost = item.cost_price
      if (!item.cost_captured) {
        if (adjustment) cost = 0
        else if (item.current_product_id && !variations(item.current_variations).length) {
          cost = item.current_cost_price
          if (cost != null) estimatedItems += 1
        } else cost = null
      }
      const qty = Number(item.qty)
      const amount = cost == null ? null : Number(cost)
      if (amount == null || !Number.isFinite(amount) || amount < 0 || !Number.isFinite(qty) || qty <= 0) {
        unknownItems += 1
      } else {
        knownCost += amount * qty
      }
    }
  }
  sales = money(sales)
  knownCost = money(knownCost)
  return {
    sales,
    knownCost,
    cost: unknownItems ? null : knownCost,
    grossProfit: unknownItems ? null : money(sales - knownCost),
    unknownItems,
    estimatedItems,
  }
}

export async function getProfitRows(orders) {
  const ids = orders.filter((order) => String(order.status).toLowerCase() === 'delivered').map((order) => order.id)
  if (!ids.length) return []
  const [rows] = await pool.query(
    `SELECT i.order_id, i.product_id, i.name, i.qty, i.cost_price, i.cost_captured,
            p.id AS current_product_id, p.cost_price AS current_cost_price,
            p.variations AS current_variations
     FROM order_items i LEFT JOIN products p ON p.id = i.product_id
     WHERE i.order_id IN (:ids)`,
    { ids },
  )
  return rows
}

export async function getProfitSummary(orders) {
  return summarizeProfit(orders, await getProfitRows(orders))
}
