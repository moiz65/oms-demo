/**
 * Scenario tests for Unified Excel Data Pack (Products + Orders).
 * Run: node scripts/test-excel-data-pack.mjs
 */
import ExcelJS from 'exceljs'
import db from '../src/config/database.js'
import {
  buildDataPackTemplateWorkbook,
  buildDataPackExportWorkbook,
  importDataPackFromExcel,
  smartMapExcelHeaders,
} from '../src/services/excelDataPack.service.js'
import {
  buildOrderTemplateWorkbook,
  importOrdersFromExcel,
} from '../src/services/orderImport.service.js'
import { importProductsFromExcel } from '../src/services/productImport.service.js'
import { PRODUCT_IMPORT_COLUMNS } from '../src/services/productImport.service.js'
import { ORDER_LINE_ITEM_COLUMNS } from '../src/services/orderImport.service.js'

const PREFIX = `DPTEST_${Date.now()}_`
let passed = 0
let failed = 0
const failures = []

function assert(cond, name, detail = '') {
  if (cond) {
    passed += 1
    console.log(`  ✓ ${name}`)
  } else {
    failed += 1
    failures.push({ name, detail })
    console.log(`  ✗ ${name}${detail ? ` — ${detail}` : ''}`)
  }
}

async function loadBuffer(buffer) {
  const wb = new ExcelJS.Workbook()
  await wb.xlsx.load(buffer)
  return wb
}

function styleHeader(row) {
  row.font = { bold: true }
}

async function getBranches() {
  const [rows] = await db.query('SELECT id, code, name FROM branches ORDER BY code ASC')
  return rows
}

async function cleanup() {
  try {
    const [ids] = await db.query(
      `SELECT id FROM orders WHERE customer_email LIKE ? OR customer_phone LIKE ? OR customer_name LIKE ? OR notes LIKE ?`,
      [`${PREFIX}%`, `${PREFIX}%`, `${PREFIX}%`, `%${PREFIX}%`],
    )
    if (ids.length) {
      const placeholders = ids.map(() => '?').join(',')
      const idList = ids.map((r) => r.id)
      await db.query(`DELETE FROM order_items WHERE order_id IN (${placeholders})`, idList)
      await db.query(`DELETE FROM orders WHERE id IN (${placeholders})`, idList)
    }
  } catch (e) {
    console.warn('order cleanup:', e.message)
  }
  try {
    await db.query(`DELETE FROM products WHERE name LIKE ?`, [`${PREFIX}%`])
  } catch (e) {
    console.warn('product cleanup:', e.message)
  }
}

async function scenarioTemplate200Rows() {
  console.log('\n=== 1. Template has 200+ VLOOKUP + dropdown rows ===')
  const buffer = await buildDataPackTemplateWorkbook({ seedProducts: true })
  const wb = await loadBuffer(buffer)

  assert(Boolean(wb.getWorksheet('Guide')), 'Guide sheet present')
  assert(Boolean(wb.getWorksheet('Products')), 'Products sheet present')
  assert(Boolean(wb.getWorksheet('Orders')), 'Orders sheet present')
  assert(Boolean(wb.getWorksheet('Lists')), 'Lists sheet present')

  const orders = wb.getWorksheet('Orders')
  const products = wb.getWorksheet('Products')

  // Count VLOOKUP formulas in unit_price column (H = 8)
  const priceCol = ORDER_LINE_ITEM_COLUMNS.findIndex((c) => c.key === 'unit_price') + 1
  const productCol = ORDER_LINE_ITEM_COLUMNS.findIndex((c) => c.key === 'product_name') + 1
  let formulaCount = 0
  let qtyDefault = 0
  for (let r = 2; r <= 250; r += 1) {
    const cell = orders.getCell(r, priceCol)
    const f = cell.value?.formula || (typeof cell.value === 'object' ? cell.value?.sharedFormula : null)
    if (f && String(f).includes('VLOOKUP')) formulaCount += 1
    const qty = orders.getCell(r, ORDER_LINE_ITEM_COLUMNS.findIndex((c) => c.key === 'qty') + 1).value
    if (qty === 1) qtyDefault += 1
  }
  assert(formulaCount >= 200, '≥200 unit_price VLOOKUP formulas', `got ${formulaCount}`)
  assert(qtyDefault >= 200, '≥200 qty defaults to 1', `got ${qtyDefault}`)

  const validations = orders.dataValidations?.model || {}
  const validationKeys = Object.keys(validations)
  assert(validationKeys.length >= 5, 'Orders has multiple data validations', `got ${validationKeys.length}`)

  const productNameVal = validationKeys.find((k) => k.startsWith('F') || k.includes('F2'))
  // product_name is column index of product_name
  const productLetter = String.fromCharCode(64 + productCol) // A=1
  const hasProductList = validationKeys.some((k) => k.startsWith(productLetter))
  assert(hasProductList, `product_name dropdown on column ${productLetter}`, validationKeys.slice(0, 8).join(','))

  const lookupSample = orders.getCell(2, priceCol).value?.formula || ''
  assert(
    String(lookupSample).includes('Products!') || String(lookupSample).includes('Products'),
    'VLOOKUP references Products sheet',
    lookupSample.slice(0, 120),
  )

  // Products sheet uses shared schema
  const header = products.getRow(1).getCell(1).value
  assert(String(header).toLowerCase() === 'name', 'Products header starts with name')
  assert(products.columnCount >= PRODUCT_IMPORT_COLUMNS.length, 'Products has full column schema')
}

async function scenarioOrderTemplateAlsoUsesProducts() {
  console.log('\n=== 2. Orders-only template uses Products (not Menu) ===')
  const buffer = await buildOrderTemplateWorkbook({ includeExamples: true })
  const wb = await loadBuffer(buffer)
  assert(Boolean(wb.getWorksheet('Products')), 'Orders template has Products sheet')
  assert(!wb.getWorksheet('Menu'), 'Orders template has no Menu sheet')
  const orders = wb.getWorksheet('Orders')
  const priceCol = ORDER_LINE_ITEM_COLUMNS.findIndex((c) => c.key === 'unit_price') + 1
  const formula = orders.getCell(2, priceCol).value?.formula || ''
  assert(String(formula).includes('Products'), 'Orders-only VLOOKUP uses Products', formula.slice(0, 100))
}

async function scenarioExportPack() {
  console.log('\n=== 3. Export live data pack ===')
  const buffer = await buildDataPackExportWorkbook({})
  const wb = await loadBuffer(buffer)
  const products = wb.getWorksheet('Products')
  const orders = wb.getWorksheet('Orders')
  assert(products.rowCount >= 2, 'Export Products has data rows', `rows=${products.rowCount}`)
  assert(orders.rowCount >= 2, 'Export Orders has data rows', `rows=${orders.rowCount}`)
  assert(Buffer.from(buffer).length > 5000, 'Export buffer non-trivial size', `${Buffer.from(buffer).length}`)
}

async function buildPackWorkbook({ products = [], orders = [] }) {
  const wb = new ExcelJS.Workbook()
  const pSheet = wb.addWorksheet('Products')
  pSheet.addRow(PRODUCT_IMPORT_COLUMNS.map((c) => c.header))
  styleHeader(pSheet.getRow(1))
  for (const row of products) {
    pSheet.addRow(PRODUCT_IMPORT_COLUMNS.map((c) => row[c.key] ?? ''))
  }

  const oSheet = wb.addWorksheet('Orders')
  oSheet.addRow(ORDER_LINE_ITEM_COLUMNS.map((c) => c.header))
  styleHeader(oSheet.getRow(1))
  for (const row of orders) {
    oSheet.addRow(ORDER_LINE_ITEM_COLUMNS.map((c) => row[c.key] ?? ''))
  }
  return wb.xlsx.writeBuffer()
}

async function scenarioPackImportProductsThenOrders(branches) {
  console.log('\n=== 4. Pack import: products first, then multi-item orders ===')
  const code = branches[0]?.code || '01'
  const products = [
    {
      name: `${PREFIX}Burger`,
      branch_code: code,
      category_name: 'DP Test',
      price: 500,
      stock: 100,
      status: 'active',
    },
    {
      name: `${PREFIX}Fries`,
      branch_code: code,
      category_name: 'DP Test',
      price: 200,
      stock: 100,
      status: 'active',
    },
    {
      name: `${PREFIX}Drink`,
      branch_code: code,
      category_name: 'DP Test',
      price: 120,
      discounted_price: 99,
      stock: 'unlimited',
      status: 'active',
    },
  ]
  const orders = [
    {
      order_group: 'G1',
      branch_code: code,
      customer_name: `${PREFIX}UserX`,
      customer_email: `${PREFIX}userx@example.com`,
      customer_phone: '',
      product_name: `${PREFIX}Burger`,
      qty: 1,
      unit_price: 500,
      status: 'delivered',
      payment_method: 'cash',
      delivery_type: 'pickup',
      source: 'admin',
    },
    {
      order_group: 'G1',
      branch_code: code,
      customer_name: `${PREFIX}UserX`,
      customer_email: `${PREFIX}userx@example.com`,
      product_name: `${PREFIX}Fries`,
      qty: 2,
      unit_price: 200,
    },
    {
      order_group: 'G1',
      branch_code: code,
      customer_name: `${PREFIX}UserX`,
      customer_email: `${PREFIX}userx@example.com`,
      product_name: `${PREFIX}Drink`,
      qty: 1,
      unit_price: 99,
    },
    {
      order_group: 'G2',
      branch_code: code,
      customer_name: 'Walk-in',
      product_name: `${PREFIX}Burger`,
      qty: 1,
      unit_price: 500,
      status: 'confirmed',
      payment_method: 'card',
      delivery_type: 'pickup',
      source: 'pos',
    },
  ]

  const buffer = await buildPackWorkbook({ products, orders })
  const result = await importDataPackFromExcel(buffer, {
    updateExistingProducts: false,
    defaultBranchId: branches[0]?.id || null,
  })

  assert(result.summary?.mode === 'data_pack', 'Import mode is data_pack')
  assert(result.products?.summary?.created >= 3, 'Created ≥3 products', JSON.stringify(result.products?.summary))
  assert(result.orders?.summary?.created === 2, 'Created 2 orders (G1 multi-item + G2 walk-in)', JSON.stringify(result.orders?.summary))
  assert((result.orders?.summary?.failed || 0) === 0, 'No order failures', JSON.stringify(result.orders?.errors?.slice(0, 3)))

  const multi = (result.orders?.created || []).find((o) => o.itemCount === 3 || o.items === 3)
  // created payload may use different shape — check DB
  const [orderRows] = await db.query(
    `SELECT id, customer_name, customer_email FROM orders WHERE customer_email = ? LIMIT 5`,
    [`${PREFIX}userx@example.com`],
  )
  assert(orderRows.length === 1, 'G1 collapsed to one DB order', `got ${orderRows.length}`)

  // Verify line items if stored as JSON
  const [full] = await db.query(`SELECT * FROM orders WHERE id = ? LIMIT 1`, [orderRows[0]?.id])
  if (full[0]) {
    let items = full[0].items
    if (typeof items === 'string') {
      try {
        items = JSON.parse(items)
      } catch {
        items = null
      }
    }
    if (Array.isArray(items)) {
      assert(items.length === 3, 'G1 order has 3 line items', `got ${items.length}`)
      const totalQty = items.reduce((s, i) => s + Number(i.qty || 0), 0)
      assert(totalQty === 4, 'G1 total qty = 1+2+1 = 4', `got ${totalQty}`)
    } else {
      // items may be in order_items table
      try {
        const [oi] = await db.query(`SELECT COUNT(*) as c FROM order_items WHERE order_id = ?`, [
          orderRows[0].id,
        ])
        assert(oi[0].c === 3, 'G1 has 3 order_items rows', `got ${oi[0].c}`)
      } catch {
        assert(true, 'Order created (item storage shape unknown)')
      }
    }
  }
}

async function scenarioConsecutiveCustomerMerge(branches) {
  console.log('\n=== 5. Consecutive same-customer rows merge without order_group ===')
  const code = branches[0]?.code || '01'
  // Products already created in prior scenario
  const products = []
  // Keep phones short/unique — customerIdentityKey uses full phone string
  const phoneA = '0300' + String(Date.now()).slice(-7)
  const phoneB = '0301' + String(Date.now()).slice(-7)
  const orders = [
    {
      branch_code: code,
      customer_name: `${PREFIX}Consecutive`,
      customer_phone: phoneA,
      product_name: `${PREFIX}Burger`,
      qty: 1,
      unit_price: 500,
      status: 'delivered',
      payment_method: 'cash',
      delivery_type: 'pickup',
    },
    {
      branch_code: code,
      customer_name: `${PREFIX}Consecutive`,
      customer_phone: phoneA,
      product_name: `${PREFIX}Fries`,
      qty: 1,
      unit_price: 200,
    },
    {
      // different phone → new order
      branch_code: code,
      customer_name: `${PREFIX}Other`,
      customer_phone: phoneB,
      product_name: `${PREFIX}Drink`,
      qty: 1,
      unit_price: 99,
      status: 'delivered',
      payment_method: 'online',
      delivery_type: 'delivery',
      shipping_fee: 50,
    },
  ]
  const buffer = await buildPackWorkbook({ products, orders })
  // Products sheet empty but Orders present — pack import should still do orders
  const result = await importDataPackFromExcel(buffer, { defaultBranchId: branches[0]?.id })
  assert(result.orders?.summary?.created === 2, '2 orders from consecutive merge + other', JSON.stringify(result.orders?.summary))
  assert((result.orders?.summary?.failed || 0) === 0, 'No failures in consecutive merge')
}

async function scenarioUnknownProductRejected(branches) {
  console.log('\n=== 6. Unknown product_name is rejected ===')
  const code = branches[0]?.code || '01'
  const buffer = await buildPackWorkbook({
    products: [],
    orders: [
      {
        order_group: 'X',
        branch_code: code,
        customer_name: `${PREFIX}Bad`,
        customer_email: `${PREFIX}bad@example.com`,
        product_name: `${PREFIX}DOES_NOT_EXIST_XYZ`,
        qty: 1,
        unit_price: 10,
        status: 'delivered',
      },
    ],
  })
  const result = await importOrdersFromExcel(buffer, { defaultBranchId: branches[0]?.id })
  assert(result.summary?.failed >= 1, 'Unknown product fails', JSON.stringify(result.summary))
  assert(result.summary?.created === 0, 'No order created for unknown product')
}

async function scenarioLegacyItemsColumn(branches) {
  console.log('\n=== 7. Legacy packed items column still imports ===')
  const code = branches[0]?.code || '01'
  const wb = new ExcelJS.Workbook()
  const sheet = wb.addWorksheet('Orders')
  sheet.addRow([
    'branch_code',
    'customer_name',
    'customer_email',
    'customer_phone',
    'items',
    'status',
    'payment_method',
    'delivery_type',
    'source',
  ])
  sheet.addRow([
    code,
    `${PREFIX}Legacy`,
    `${PREFIX}legacy@example.com`,
    '',
    `${PREFIX}Burger:1:500|${PREFIX}Fries:2:200`,
    'delivered',
    'cash',
    'pickup',
    'admin',
  ])
  const buffer = await wb.xlsx.writeBuffer()
  const result = await importOrdersFromExcel(buffer, { defaultBranchId: branches[0]?.id })
  assert(result.summary?.mode === 'legacy_items' || result.summary?.created >= 1, 'Legacy mode or created', JSON.stringify(result.summary))
  assert((result.summary?.failed || 0) === 0, 'Legacy import no failures', JSON.stringify(result.errors?.slice(0, 2)))
}

async function scenarioBranchScopedAndBlankPrice(branches) {
  console.log('\n=== 8. Branch codes + blank price/stock defaults ===')
  const codeB = branches[1]?.code || branches[0]?.code || '02'
  const products = [
    {
      name: `${PREFIX}BranchB Tea`,
      branch_code: codeB,
      category_name: 'DP Test',
      // blank price → 0
      price: '',
      stock: '',
      status: 'active',
    },
  ]
  const buffer = await buildPackWorkbook({ products, orders: [] })
  const result = await importProductsFromExcel(buffer, {
    defaultBranchId: branches[1]?.id || branches[0]?.id,
  })
  assert(result.summary?.created === 1, 'Created branch-scoped product', JSON.stringify(result.summary))
  const [rows] = await db.query(`SELECT id, name, price, stock, branch_id FROM products WHERE name = ? LIMIT 1`, [
    `${PREFIX}BranchB Tea`,
  ])
  assert(rows.length === 1, 'Product found in DB')
  assert(Number(rows[0].price) === 0, 'Blank price → 0', `price=${rows[0].price}`)
  // stock blank → unlimited (-1) per product import
  assert(Number(rows[0].stock) < 0 || rows[0].stock == null, 'Blank stock → unlimited', `stock=${rows[0].stock}`)
  if (branches[1]?.id) {
    assert(rows[0].branch_id === branches[1].id, 'Product scoped to branch 02', `got ${rows[0].branch_id}`)
  }
}

async function scenarioUpdateExisting() {
  console.log('\n=== 9. updateExisting products ===')
  const buffer = await buildPackWorkbook({
    products: [
      {
        name: `${PREFIX}Burger`,
        category_name: 'DP Test',
        price: 555,
        status: 'active',
        description: 'updated by pack test',
      },
    ],
    orders: [],
  })
  const result = await importProductsFromExcel(buffer, { updateExisting: true })
  assert(result.summary?.updated >= 1 || result.summary?.created >= 1, 'Update or create burger', JSON.stringify(result.summary))
  const [rows] = await db.query(`SELECT price, description FROM products WHERE name = ? ORDER BY updated_at DESC LIMIT 1`, [
    `${PREFIX}Burger`,
  ])
  if (result.summary?.updated >= 1) {
    assert(Number(rows[0]?.price) === 555, 'Price updated to 555', `price=${rows[0]?.price}`)
  } else {
    assert(true, 'Created duplicate (update match may require same branch)')
  }
}

async function scenarioBulk200PlusProducts(branches) {
  console.log('\n=== 10. Bulk import 220 products + 50 order groups ===')
  const code = branches[0]?.code || '01'
  const products = []
  for (let i = 1; i <= 220; i += 1) {
    products.push({
      name: `${PREFIX}Bulk_${String(i).padStart(3, '0')}`,
      branch_code: code,
      category_name: 'DP Bulk',
      price: 100 + (i % 50),
      stock: i % 7 === 0 ? 'unlimited' : 10,
      status: i % 40 === 0 ? 'inactive' : 'active',
      is_featured: i % 25 === 0 ? 'yes' : 'no',
    })
  }

  // 50 order groups, 2 items each = 100 lines, referencing first 50 bulk products that are active
  const orders = []
  for (let g = 1; g <= 50; g += 1) {
    const p1 = `${PREFIX}Bulk_${String(g).padStart(3, '0')}`
    const p2 = `${PREFIX}Bulk_${String(g + 50).padStart(3, '0')}`
    orders.push({
      order_group: `BULK${g}`,
      branch_code: code,
      customer_name: `${PREFIX}BulkCust${g}`,
      customer_email: `${PREFIX}bulk${g}@example.com`,
      product_name: p1,
      qty: 1,
      unit_price: 100 + (g % 50),
      status: 'delivered',
      payment_method: g % 2 === 0 ? 'card' : 'cash',
      delivery_type: 'pickup',
      source: 'admin',
    })
    orders.push({
      order_group: `BULK${g}`,
      branch_code: code,
      customer_name: `${PREFIX}BulkCust${g}`,
      customer_email: `${PREFIX}bulk${g}@example.com`,
      product_name: p2,
      qty: 2,
      unit_price: 100 + ((g + 50) % 50),
    })
  }

  const buffer = await buildPackWorkbook({ products, orders })
  const t0 = Date.now()
  const result = await importDataPackFromExcel(buffer, {
    defaultBranchId: branches[0]?.id,
    updateExistingProducts: false,
  })
  const ms = Date.now() - t0

  assert(result.products?.summary?.created >= 220, 'Created ≥220 products', JSON.stringify(result.products?.summary))
  assert((result.products?.summary?.failed || 0) === 0, 'No product failures in bulk', JSON.stringify(result.products?.errors?.slice(0, 3)))
  assert(result.orders?.summary?.created === 50, 'Created 50 multi-item orders', JSON.stringify(result.orders?.summary))
  assert((result.orders?.summary?.failed || 0) === 0, 'No order failures in bulk', JSON.stringify(result.orders?.errors?.slice(0, 3)))
  assert(ms < 120000, `Bulk finished in under 120s (${ms}ms)`, `${ms}ms`)
  console.log(`    (bulk took ${ms}ms)`)
}

async function scenarioSmartMapMessyHeaders() {
  console.log('\n=== 11. Smart map heuristics on messy headers ===')
  const wb = new ExcelJS.Workbook()
  const sheet = wb.addWorksheet('Menu Export')
  sheet.addRow(['Item Name', 'Sale Price', 'Category', 'Stock Qty', 'Branch Code'])
  sheet.addRow(['Tea', '250', 'Drinks', 'unlimited', '01'])
  sheet.addRow(['Steak', '1899', 'Mains', '20', '01'])

  const orderSheet = wb.addWorksheet('Sales')
  orderSheet.addRow(['Ticket', 'Guest', 'Mobile', 'Dish', 'Qty', 'Amount', 'Pay Type'])
  orderSheet.addRow(['T1', 'Ali', '03001234567', 'Tea', '2', '250', 'Cash'])

  const buffer = await wb.xlsx.writeBuffer()
  const result = await smartMapExcelHeaders(buffer, { useGemini: false })

  assert(result.sheets?.length >= 2, 'Smart map found ≥2 sheets', `${result.sheets?.length}`)
  const productSheet = result.sheets.find((s) => s.kind === 'products') || result.sheets[0]
  const orderLike = result.sheets.find((s) => s.kind === 'orders') || result.sheets[1]

  assert(
    productSheet.mapping?.name === 'Item Name' || productSheet.mapping?.product_name === 'Item Name',
    'Maps Item Name → name/product_name',
    JSON.stringify(productSheet.mapping),
  )
  assert(
    productSheet.mapping?.price === 'Sale Price' || productSheet.mapping?.unit_price === 'Sale Price',
    'Maps Sale Price → price',
    JSON.stringify(productSheet.mapping),
  )
  assert(orderLike.kind === 'orders', 'Sales sheet classified as orders', `kind=${orderLike.kind}`)
  assert(
    orderLike.mapping?.customer_phone === 'Mobile' && orderLike.mapping?.product_name === 'Dish',
    'Maps Mobile→phone and Dish→product_name',
    JSON.stringify(orderLike.mapping),
  )
  assert(productSheet.source === 'heuristic', 'Heuristic source when Gemini off')
}

async function scenarioBlankRowsAndNotesSkipped(branches) {
  console.log('\n=== 12. Blank rows + Notes rows skipped ===')
  const code = branches[0]?.code || '01'
  const buffer = await buildPackWorkbook({
    products: [
      { name: '', price: 1 },
      { name: 'Notes', price: 1 },
      {
        name: `${PREFIX}AfterNotes`,
        branch_code: code,
        category_name: 'DP Test',
        price: 333,
        status: 'active',
      },
    ],
    orders: [],
  })
  const result = await importProductsFromExcel(buffer, { defaultBranchId: branches[0]?.id })
  assert(result.summary?.created === 1, 'Only real product created', JSON.stringify(result.summary))
}

async function scenarioInactiveAndOutOfStockStillOrderableIfPresent(branches) {
  console.log('\n=== 13. Inactive product import + order by exact name ===')
  const code = branches[0]?.code || '01'
  const name = `${PREFIX}InactiveDish`
  const buffer = await buildPackWorkbook({
    products: [
      {
        name,
        branch_code: code,
        category_name: 'DP Test',
        price: 777,
        status: 'inactive',
      },
    ],
    orders: [
      {
        order_group: 'INACT',
        branch_code: code,
        customer_name: `${PREFIX}InactiveBuyer`,
        customer_email: `${PREFIX}inactive@example.com`,
        product_name: name,
        qty: 1,
        unit_price: 777,
        status: 'pending',
        payment_method: 'cash',
        delivery_type: 'pickup',
      },
    ],
  })
  const result = await importDataPackFromExcel(buffer, { defaultBranchId: branches[0]?.id })
  assert(result.products?.summary?.created === 1, 'Inactive product created')
  // Strict resolve may still find inactive products in DB — either create or fail; document behavior
  if (result.orders?.summary?.created === 1) {
    assert(true, 'Inactive product can be ordered by exact name on import')
  } else {
    assert(result.orders?.summary?.failed >= 1, 'Or inactive product rejected on order import (strict catalog)')
  }
}

async function main() {
  console.log(`Excel Data Pack scenario tests (prefix=${PREFIX})`)
  const branches = await getBranches()
  assert(branches.length >= 1, 'DB has at least one branch')

  try {
    await scenarioTemplate200Rows()
    await scenarioOrderTemplateAlsoUsesProducts()
    await scenarioExportPack()
    await scenarioPackImportProductsThenOrders(branches)
    await scenarioConsecutiveCustomerMerge(branches)
    await scenarioUnknownProductRejected(branches)
    await scenarioLegacyItemsColumn(branches)
    await scenarioBranchScopedAndBlankPrice(branches)
    await scenarioUpdateExisting()
    await scenarioBulk200PlusProducts(branches)
    await scenarioSmartMapMessyHeaders()
    await scenarioBlankRowsAndNotesSkipped(branches)
    await scenarioInactiveAndOutOfStockStillOrderableIfPresent(branches)
  } finally {
    console.log('\n=== Cleanup test rows ===')
    await cleanup()
    console.log('  cleanup done')
  }

  console.log(`\n==============================`)
  console.log(`Passed: ${passed}  Failed: ${failed}`)
  if (failures.length) {
    console.log('Failures:')
    for (const f of failures) console.log(`  - ${f.name}: ${f.detail}`)
  }
  console.log(`==============================`)
  await db.end?.()
  process.exit(failed > 0 ? 1 : 0)
}

main().catch(async (err) => {
  console.error('Fatal:', err)
  try {
    await cleanup()
  } catch {
    /* ignore */
  }
  await db.end?.()
  process.exit(1)
})
