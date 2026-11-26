import ExcelJS from 'exceljs'
import { ApiError } from '../utils/response.js'
import config from '../config/index.js'
import { listProducts } from './catalog.service.js'
import { listOrders } from './order.service.js'
import {
  PRODUCT_IMPORT_COLUMNS,
  importProductsFromExcel,
  loadProductLookups,
  writeProductsWorksheet,
} from './productImport.service.js'
import {
  ORDER_LINE_ITEM_COLUMNS,
  applyOrderSheetValidations,
  addListsSheet,
  importOrdersFromExcel,
  previewOrdersFromExcel,
} from './orderImport.service.js'
import * as catalog from '../models/catalog.model.js'

const TEMPLATE_DATA_ROWS = 200
const SKIP_SHEETS = new Set([
  'guide',
  'lists',
  'examples',
  'examples_products',
  'examples_orders',
  'menu',
])

function styleHeaderRow(row) {
  row.font = { bold: true, color: { argb: 'FFFFFFFF' } }
  row.fill = {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb: 'FF1F2937' },
  }
  row.alignment = { vertical: 'middle', wrapText: true }
}

function cellText(value) {
  if (value == null) return ''
  if (typeof value === 'object') {
    if (value.text != null) return String(value.text).trim()
    if (value.result != null) return String(value.result).trim()
    if (Array.isArray(value.richText)) {
      return value.richText.map((p) => p.text || '').join('').trim()
    }
  }
  return String(value).trim()
}

function normalizeHeader(value) {
  return cellText(value)
    .toLowerCase()
    .replace(/\s+/g, '_')
    .replace(/[^a-z0-9_]/g, '')
}

function normalizeBranchCode(value) {
  const raw = cellText(value).toUpperCase()
  if (!raw) return ''
  if (/^\d{1,2}$/.test(raw)) return raw.padStart(2, '0')
  return raw
}

function addGuideSheet(workbook) {
  const sheet = workbook.addWorksheet('Guide', { state: 'visible' })
  sheet.getColumn(1).width = 28
  sheet.getColumn(2).width = 72
  const rows = [
    ['Unified Excel Data Pack', 'Products + Orders in one linked workbook'],
    [],
    ['Sheets', ''],
    ['Guide', 'This overview (safe to ignore on import).'],
    ['Products', 'Create / update menu items. Column schema matches product import.'],
    ['Orders', 'One row = one line item. product_name dropdown + unit_price VLOOKUP read from Products.'],
    ['Lists', 'Hidden lists that power status / payment / delivery / source / branch dropdowns.'],
    ['Examples_Products', 'Sample product rows (not imported).'],
    ['Examples_Orders', 'Sample multi-item orders (not imported).'],
    [],
    ['Migrate workflow', ''],
    ['1', 'Download this pack (or Export current data).'],
    ['2', 'Fill Products first (name + price minimum). Add categories/branches as needed.'],
    ['3', 'Fill Orders using product_name dropdowns. Same order_group = one multi-item order.'],
    ['4', 'Import the pack in admin — products run first, then orders.'],
    [],
    ['Messy files', ''],
    [
      'Smart map',
      'If headers do not match, use Smart map (Gemini) in the import dialog to suggest column mapping.',
    ],
    [],
    ['Notes', ''],
    ['-', 'Do not rename Products or Orders sheet titles.'],
    ['-', 'product_name and qty have dropdowns. unit_price auto-fills; line_total = qty × unit_price.'],
    ['-', 'Standalone product-only or order-only templates still work.'],
  ]
  rows.forEach((r) => sheet.addRow(r))
  sheet.getRow(1).font = { bold: true, size: 14 }
}

function addProductExamplesSheet(workbook, branches) {
  const sheet = workbook.addWorksheet('Examples_Products')
  sheet.addRow(PRODUCT_IMPORT_COLUMNS.map((c) => c.header))
  styleHeaderRow(sheet.getRow(1))
  PRODUCT_IMPORT_COLUMNS.forEach((col, i) => {
    sheet.getColumn(i + 1).width = col.width
  })
  const codeA = normalizeBranchCode(branches[0]?.code) || '01'
  const nameA = branches[0]?.name || 'Branch A'
  sheet.addRow([
    'Pack Tea',
    '',
    'Beverages',
    '',
    250,
    '',
    'unlimited',
    'active',
    '',
    '',
    'no',
    0,
    '',
    '',
    '',
    'none',
    '',
    'all',
    '',
  ])
  sheet.addRow([
    'Pack Burger',
    codeA,
    'Mains',
    'House',
    450,
    399,
    50,
    'active',
    'Classic burger',
    'Popular',
    'yes',
    1,
    '',
    '',
    '',
    'none',
    '',
    nameA,
    '',
  ])
  sheet.addRow([])
  sheet.addRow(['Notes'])
  sheet.addRow(['- Import ignores this sheet. Copy useful rows into Products.'])
}

function addOrderExamplesSheet(workbook, branches, sampleProductNames = []) {
  const sheet = workbook.addWorksheet('Examples_Orders')
  sheet.addRow(ORDER_LINE_ITEM_COLUMNS.map((c) => c.header))
  styleHeaderRow(sheet.getRow(1))
  ORDER_LINE_ITEM_COLUMNS.forEach((col, i) => {
    sheet.getColumn(i + 1).width = col.width
  })
  const codeA = normalizeBranchCode(branches[0]?.code) || '01'
  const nameA = branches[0]?.name || 'Branch A'
  const p1 = sampleProductNames[0] || 'Pack Burger'
  const p2 = sampleProductNames[1] || 'Pack Tea'
  sheet.addRow([
    'A',
    codeA,
    'User X',
    'userx@example.com',
    '03001234567',
    p1,
    1,
    450,
    450,
    'delivered',
    'cash',
    'pickup',
    '',
    'Table 4',
    '',
    'admin',
    nameA,
  ])
  sheet.addRow(['A', codeA, 'User X', 'userx@example.com', '03001234567', p2, 2, 250, 500, '', '', '', '', '', '', '', ''])
  sheet.addRow([])
  sheet.addRow(['Notes'])
  sheet.addRow(['- Same order_group A = one order with two line items.'])
  sheet.addRow(['- qty dropdown + line_total = qty × unit_price.'])
  sheet.addRow(['- Import ignores this sheet. Copy into Orders.'])
}

async function writeOrdersSheet(workbook, { orders = [], lookups, productsLookup, blankRows = TEMPLATE_DATA_ROWS }) {
  const lists = addListsSheet(workbook, lookups.branches)
  const sheet = workbook.addWorksheet('Orders')
  sheet.addRow(ORDER_LINE_ITEM_COLUMNS.map((c) => c.header))
  styleHeaderRow(sheet.getRow(1))
  ORDER_LINE_ITEM_COLUMNS.forEach((col, i) => {
    sheet.getColumn(i + 1).width = col.width
  })

  for (const order of orders) {
    const branch = lookups.branches.find((b) => b.id === order.branchId) || null
    const paymentMatch = String(order.notes || '').match(/Payment:\s*([^\n]+)/i)
    const orderGroup = String(order.id || '').trim() || `ORD-${order.createdAt || ''}`
    const lines =
      Array.isArray(order.items) && order.items.length
        ? order.items
        : [{ name: '', qty: 1, price: 0 }]

    lines.forEach((item, index) => {
      const qty = Number(item.qty) || 1
      const unitPrice = Number(item.price) || 0
      sheet.addRow([
        orderGroup,
        branch ? normalizeBranchCode(branch.code) || branch.code || '' : '',
        index === 0 ? order.customerName || '' : '',
        index === 0 ? order.customerEmail || '' : '',
        index === 0 ? order.customerPhone || '' : '',
        item.name || '',
        qty,
        unitPrice,
        qty * unitPrice,
        index === 0 ? order.status || 'delivered' : '',
        index === 0 ? paymentMatch?.[1]?.trim() || '' : '',
        index === 0 ? order.deliveryType || '' : '',
        index === 0 && order.shippingFee != null ? Number(order.shippingFee) : '',
        index === 0 ? order.notes || '' : '',
        index === 0 && order.createdAt ? new Date(order.createdAt).toISOString() : '',
        index === 0 ? order.source || 'admin' : '',
        index === 0 ? branch?.name || '' : '',
      ])
    })
  }

  const endRow = Math.max(2, sheet.rowCount + blankRows)
  applyOrderSheetValidations(sheet, lists, productsLookup, null, endRow)
  return sheet
}

async function loadOrderLookups(branchId = null) {
  const branches = await catalog.findAllBranches()
  const products = await listProducts(branchId ? { branchId } : {})
  const menuProducts = (products || []).filter((p) => {
    const status = String(p.status || 'active').toLowerCase()
    return status === 'active' || status === 'out_of_stock'
  })
  return {
    branches,
    menuProducts: menuProducts.length ? menuProducts : products || [],
  }
}

/**
 * Blank linked workbook for migrate: Products (empty/current) + Orders with dropdowns.
 */
export async function buildDataPackTemplateWorkbook({ branchId = null, seedProducts = true } = {}) {
  const [productLookups, orderLookups] = await Promise.all([
    loadProductLookups(),
    loadOrderLookups(branchId),
  ])
  const workbook = new ExcelJS.Workbook()
  workbook.creator = 'Restaurant Admin'
  workbook.created = new Date()

  addGuideSheet(workbook)

  const products =
    seedProducts
      ? branchId
        ? await listProducts({ branchId })
        : await listProducts({})
      : []

  const productsLookup = writeProductsWorksheet(workbook, {
    products: seedProducts ? products : [],
    lookups: productLookups,
    spareRows: 500,
  })

  await writeOrdersSheet(workbook, {
    orders: [],
    lookups: orderLookups,
    productsLookup,
    blankRows: TEMPLATE_DATA_ROWS,
  })

  addProductExamplesSheet(workbook, productLookups.branches)
  addOrderExamplesSheet(
    workbook,
    orderLookups.branches,
    (productsLookup.lastRow > 2
      ? products.slice(0, 3).map((p) => p.name)
      : ['Pack Burger', 'Pack Tea']
    ).filter(Boolean),
  )

  workbook.views = [
    { activeTab: workbook.worksheets.findIndex((ws) => ws.name === 'Products') },
  ]

  return workbook.xlsx.writeBuffer()
}

/**
 * Export live Products + Orders into one linked pack.
 */
export async function buildDataPackExportWorkbook({ branchId = null } = {}) {
  const [productLookups, orderLookups, products, orders] = await Promise.all([
    loadProductLookups(),
    loadOrderLookups(branchId),
    listProducts(branchId ? { branchId } : {}),
    listOrders({ branchId: branchId || undefined }),
  ])

  const workbook = new ExcelJS.Workbook()
  workbook.creator = 'Restaurant Admin'
  workbook.created = new Date()

  addGuideSheet(workbook)
  const productsLookup = writeProductsWorksheet(workbook, {
    products,
    lookups: productLookups,
    spareRows: 500,
  })
  await writeOrdersSheet(workbook, {
    orders,
    lookups: orderLookups,
    productsLookup,
    blankRows: TEMPLATE_DATA_ROWS,
  })
  addProductExamplesSheet(workbook, productLookups.branches)
  addOrderExamplesSheet(
    workbook,
    orderLookups.branches,
    products.slice(0, 3).map((p) => p.name),
  )

  return workbook.xlsx.writeBuffer()
}

function parseProductNameMap(raw) {
  if (!raw) return {}
  if (typeof raw === 'object' && !Array.isArray(raw)) return raw
  if (typeof raw === 'string') {
    try {
      const parsed = JSON.parse(raw)
      return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {}
    } catch {
      return {}
    }
  }
  return {}
}

/**
 * Dry-run: count products/orders and list unknown product names (no DB writes).
 */
export async function previewDataPackFromExcel(
  buffer,
  { defaultBranchId = null, productNameMap = {} } = {},
) {
  if (!buffer?.length) throw new ApiError(400, 'Excel file is required')

  const workbook = new ExcelJS.Workbook()
  await workbook.xlsx.load(buffer)
  const productNameMapObj = parseProductNameMap(productNameMap)

  const productsSheet = workbook.getWorksheet('Products')
  let productRows = 0
  const productNamesInFile = new Set()
  if (productsSheet) {
    const headerMap = {}
    productsSheet.getRow(1).eachCell((cell, col) => {
      const key = normalizeHeader(cell.value)
      if (key) headerMap[col] = key
    })
    const rowCount = productsSheet.actualRowCount || productsSheet.rowCount || 0
    for (let r = 2; r <= rowCount; r += 1) {
      const raw = {}
      let hasAny = false
      Object.entries(headerMap).forEach(([col, key]) => {
        const value = cellText(productsSheet.getRow(r).getCell(Number(col)).value)
        raw[key] = value
        if (value) hasAny = true
      })
      if (!hasAny || /^notes?$/i.test(raw.name || '')) continue
      if (!raw.name) continue
      productRows += 1
      productNamesInFile.add(raw.name)
    }
  }

  const ordersPreview = await previewOrdersFromExcel(buffer, {
    defaultBranchId,
    productNameMap: productNameMapObj,
  })

  // Names present on Products sheet in this file won't be "unknown" after product import
  const unknownProducts = (ordersPreview.unknownProducts || [])
    .map((u) => ({
      ...u,
      inFileProductsSheet: productNamesInFile.has(u.name),
    }))
    .filter((u) => !u.inFileProductsSheet)

  const blockingUnknowns = unknownProducts.length
  const canImportClean =
    (!ordersPreview.found || ordersPreview.orderGroups > 0 || productRows > 0) &&
    blockingUnknowns === 0 &&
    (ordersPreview.issues || []).length === 0

  return {
    ready: canImportClean || productRows > 0,
    blockers: {
      unknownProductCount: blockingUnknowns,
      issueCount: (ordersPreview.issues || []).length,
    },
    products: {
      sheetFound: Boolean(productsSheet),
      rows: productRows,
    },
    orders: {
      ...ordersPreview,
      unknownProducts,
    },
    recommendations: [
      blockingUnknowns
        ? `Map or create ${blockingUnknowns} unknown product name(s) before importing orders.`
        : null,
      productRows && ordersPreview.found
        ? 'Import will create/update products first, then orders.'
        : null,
      !productRows && ordersPreview.found && blockingUnknowns
        ? 'Enable “Create missing products” or map names to catalog items.'
        : null,
    ].filter(Boolean),
  }
}

/**
 * Import Products sheet first, then Orders sheet from the same workbook buffer.
 */
export async function importDataPackFromExcel(
  buffer,
  {
    defaultBranchId = null,
    updateExistingProducts = false,
    createMissingProducts = false,
    productNameMap = {},
  } = {},
) {
  if (!buffer?.length) throw new ApiError(400, 'Excel file is required')

  const workbook = new ExcelJS.Workbook()
  await workbook.xlsx.load(buffer)
  const productNameMapObj = parseProductNameMap(productNameMap)

  const hasProducts = Boolean(workbook.getWorksheet('Products'))
  const hasOrders = Boolean(
    workbook.getWorksheet('Orders') ||
      workbook.worksheets.some((ws) => {
        const name = String(ws.name || '').toLowerCase()
        if (['examples', 'menu', 'lists', 'products', 'guide'].includes(name)) return false
        const headers = []
        ws.getRow(1).eachCell((cell) => headers.push(normalizeHeader(cell.value)))
        return headers.includes('product_name') || headers.includes('items')
      }),
  )
  if (!hasProducts && !hasOrders) {
    throw new ApiError(400, 'Data pack must include a Products and/or Orders sheet')
  }

  let productsResult = null
  let ordersResult = null

  if (hasProducts) {
    productsResult = await importProductsFromExcel(buffer, {
      updateExisting: updateExistingProducts,
      defaultBranchId,
    })
  }

  if (hasOrders) {
    ordersResult = await importOrdersFromExcel(buffer, {
      defaultBranchId,
      createMissingProducts,
      productNameMap: productNameMapObj,
    })
  }

  return {
    summary: {
      products: productsResult?.summary || null,
      orders: ordersResult?.summary || null,
      mode: 'data_pack',
      createMissingProducts,
      mappedNames: Object.keys(productNameMapObj).length,
    },
    products: productsResult,
    orders: ordersResult,
  }
}

/**
 * Rewrite a messy workbook into an official Products + Orders data pack using sheet mappings.
 * `sheetMappings`: [{ sheetName, kind: 'products'|'orders', mapping: { targetKey: sourceHeader } }]
 */
export async function applySmartMapToWorkbook(
  buffer,
  { sheetMappings = null, useGemini = true, defaultBranchId = null } = {},
) {
  if (!buffer?.length) throw new ApiError(400, 'Excel file is required')

  const source = new ExcelJS.Workbook()
  await source.xlsx.load(buffer)

  let mappings = sheetMappings
  if (!mappings?.length) {
    const auto = await smartMapExcelHeaders(buffer, { useGemini })
    mappings = (auto.sheets || []).map((s) => ({
      sheetName: s.sheetName,
      kind: s.kind,
      mapping: s.mapping,
    }))
  }

  const productRows = []
  const orderRows = []

  for (const spec of mappings) {
    if (!spec?.sheetName || !spec?.mapping) continue
    const ws = source.getWorksheet(spec.sheetName)
    if (!ws) continue
    const headers = collectSheetHeaders(ws)
    const headerToCol = Object.fromEntries(headers.map((h) => [h.header, h.index]))
    const rowCount = ws.actualRowCount || ws.rowCount || 0
    const kind = spec.kind === 'orders' ? 'orders' : 'products'
    const targets =
      kind === 'orders'
        ? ORDER_LINE_ITEM_COLUMNS.map((c) => c.key)
        : PRODUCT_IMPORT_COLUMNS.map((c) => c.key)

    for (let r = 2; r <= rowCount; r += 1) {
      const out = {}
      let hasAny = false
      for (const key of targets) {
        if (key === 'line_total') continue
        const sourceHeader = spec.mapping[key]
        if (!sourceHeader) {
          out[key] = ''
          continue
        }
        const col = headerToCol[sourceHeader]
        if (!col) {
          out[key] = ''
          continue
        }
        const value = cellText(ws.getRow(r).getCell(col).value)
        out[key] = value
        if (value) hasAny = true
      }
      if (!hasAny) continue
      if (kind === 'products') {
        if (!out.name) continue
        productRows.push(out)
      } else {
        if (!out.product_name && !out.order_group) continue
        orderRows.push(out)
      }
    }
  }

  if (!productRows.length && !orderRows.length) {
    throw new ApiError(400, 'Smart map apply produced no product or order rows')
  }

  const [productLookups, orderLookups] = await Promise.all([
    loadProductLookups(),
    loadOrderLookups(defaultBranchId),
  ])

  const workbook = new ExcelJS.Workbook()
  workbook.creator = 'Restaurant Admin'
  workbook.created = new Date()
  addGuideSheet(workbook)

  const spare = Math.max(500, productRows.length + 50)
  const productsLookup = writeProductsWorksheet(workbook, {
    products: [],
    lookups: productLookups,
    spareRows: spare,
  })
  const pSheet = workbook.getWorksheet('Products')
  for (const row of productRows) {
    pSheet.addRow(PRODUCT_IMPORT_COLUMNS.map((c) => row[c.key] ?? ''))
  }

  const listsRefs = addListsSheet(workbook, orderLookups.branches)
  const oSheet = workbook.addWorksheet('Orders')
  oSheet.addRow(ORDER_LINE_ITEM_COLUMNS.map((c) => c.header))
  styleHeaderRow(oSheet.getRow(1))
  ORDER_LINE_ITEM_COLUMNS.forEach((col, i) => {
    oSheet.getColumn(i + 1).width = col.width
  })
  for (const row of orderRows) {
    oSheet.addRow(
      ORDER_LINE_ITEM_COLUMNS.map((c) => (c.key === 'line_total' ? '' : row[c.key] ?? '')),
    )
  }

  const endRow = Math.max(2, orderRows.length + TEMPLATE_DATA_ROWS)
  applyOrderSheetValidations(oSheet, listsRefs, productsLookup, null, endRow)

  addProductExamplesSheet(workbook, productLookups.branches)
  addOrderExamplesSheet(
    workbook,
    orderLookups.branches,
    productRows.slice(0, 3).map((p) => p.name).filter(Boolean),
  )

  return {
    buffer: await workbook.xlsx.writeBuffer(),
    summary: {
      products: productRows.length,
      orderLines: orderRows.length,
      sheetsMapped: mappings.length,
    },
  }
}

function collectSheetHeaders(sheet, maxCols = 40) {
  const headers = []
  const row = sheet.getRow(1)
  for (let c = 1; c <= maxCols; c += 1) {
    const raw = cellText(row.getCell(c).value)
    if (!raw && c > 1 && !cellText(row.getCell(c + 1).value)) break
    if (raw) headers.push({ index: c, header: raw, normalized: normalizeHeader(raw) })
  }
  return headers
}

function heuristicMap(headers, targets) {
  const used = new Set()
  const mapping = {}
  const aliases = {
    name: ['product', 'item', 'title', 'product_name', 'item_name', 'dish', 'item_name'],
    price: ['unit_price', 'amount', 'cost', 'rate', 'mrp', 'sale_price'],
    discounted_price: ['sale_price', 'offer_price', 'discount_price'],
    qty: ['quantity', 'qty', 'count', 'pcs'],
    product_name: ['product', 'item', 'item_name', 'dish', 'menu_item', 'product_title'],
    customer_name: ['customer', 'client', 'guest', 'customer_name', 'buyer'],
    customer_phone: ['phone', 'mobile', 'contact', 'tel', 'cellphone', 'cell'],
    customer_email: ['email', 'mail', 'e_mail'],
    branch_code: ['branch_code', 'store_code', 'outlet_code', 'location_code'],
    branch_name: ['branch_name', 'store', 'outlet', 'location', 'branch'],
    payment_method: ['payment', 'pay_method', 'pay_type', 'paytype'],
    delivery_type: ['delivery', 'fulfillment', 'order_type'],
    order_group: ['group', 'order_id', 'order_no', 'invoice', 'ticket', 'ticket_no'],
    status: ['order_status', 'state'],
    unit_price: ['amount', 'price', 'unit_price', 'line_total', 'rate'],
    category_name: ['category', 'cat', 'section'],
    brand_name: ['brand', 'make'],
    stock: ['inventory', 'qty_stock', 'on_hand', 'stock_qty'],
    description: ['desc', 'details', 'about'],
    image_url: ['image', 'photo', 'img', 'picture'],
  }

  // Prefer exact normalized matches, then alias equality, then includes (longer aliases first)
  for (const target of targets) {
    const aliasList = [target, ...(aliases[target] || [])]
    let best = null
    for (const h of headers) {
      if (used.has(h.index)) continue
      if (h.normalized === target || aliasList.includes(h.normalized)) {
        best = h
        break
      }
    }
    if (!best) {
      const fuzzy = [...aliasList].sort((a, b) => b.length - a.length)
      for (const h of headers) {
        if (used.has(h.index)) continue
        if (fuzzy.some((a) => a.length >= 3 && h.normalized.includes(a))) {
          best = h
          break
        }
      }
    }
    if (best) {
      used.add(best.index)
      mapping[target] = best.header
    } else {
      mapping[target] = null
    }
  }
  return mapping
}

function detectSheetKind(name, normalized) {
  const orderSignals = [
    'product_name',
    'order_group',
    'customer_phone',
    'customer_name',
    'customer_email',
    'items',
    'qty',
    'unit_price',
    'payment_method',
    'delivery_type',
    'guest',
    'mobile',
    'dish',
    'ticket',
    'pay_type',
  ]
  const productSignals = [
    'category_name',
    'brand_name',
    'discounted_price',
    'stock',
    'tax_code',
    'addon_mode',
    'variations',
    'is_featured',
    'image_url',
  ]

  const orderHits = orderSignals.filter((s) =>
    normalized.includes(s) || normalized.some((h) => h.includes(s)),
  ).length
  const productHits = productSignals.filter((s) =>
    normalized.includes(s) || normalized.some((h) => h.includes(s)),
  ).length

  const lower = String(name || '').toLowerCase()
  if (lower === 'orders' || /sales|order|ticket|invoice/.test(lower)) return 'orders'
  if (lower === 'products' || /product|menu|catalog|item/.test(lower)) {
    // "Menu Export" with only catalog cols → products; if it also looks like sales, prefer orders
    if (orderHits >= 3 && productHits <= 1) return 'orders'
    return 'products'
  }
  if (orderHits >= 2 && orderHits >= productHits) return 'orders'
  if (productHits >= 1 || (normalized.includes('name') && normalized.includes('price'))) {
    return 'products'
  }
  if (orderHits >= 1) return 'orders'
  return 'unknown'
}

async function callGeminiJson(prompt) {
  const apiKey = config.geminiApiKey
  if (!apiKey) {
    throw new ApiError(400, 'GEMINI_API_KEY is not configured')
  }
  const model = config.geminiModel || 'gemini-2.0-flash'
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`
  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [{ role: 'user', parts: [{ text: prompt }] }],
      generationConfig: {
        temperature: 0.1,
        responseMimeType: 'application/json',
      },
    }),
  })
  const body = await response.json().catch(() => ({}))
  if (!response.ok) {
    const msg =
      body?.error?.message ||
      `Gemini request failed (${response.status})`
    throw new ApiError(502, msg)
  }
  const text =
    body?.candidates?.[0]?.content?.parts?.map((p) => p.text || '').join('') || ''
  try {
    return JSON.parse(text)
  } catch {
    const match = text.match(/\{[\s\S]*\}/)
    if (match) return JSON.parse(match[0])
    throw new ApiError(502, 'Gemini returned invalid JSON')
  }
}

/**
 * Suggest column mapping for messy Excel files (heuristic + optional Gemini).
 */
export async function smartMapExcelHeaders(buffer, { useGemini = true } = {}) {
  if (!buffer?.length) throw new ApiError(400, 'Excel file is required')

  const workbook = new ExcelJS.Workbook()
  await workbook.xlsx.load(buffer)

  const productTargets = PRODUCT_IMPORT_COLUMNS.map((c) => c.key)
  const orderTargets = ORDER_LINE_ITEM_COLUMNS.map((c) => c.key)

  const sheets = []
  for (const ws of workbook.worksheets) {
    const name = String(ws.name || '').trim()
    if (!name || SKIP_SHEETS.has(name.toLowerCase())) continue
    const headers = collectSheetHeaders(ws)
    if (!headers.length) continue

    const normalized = headers.map((h) => h.normalized)
    const kind = detectSheetKind(name, normalized)
    const targets = kind === 'orders' ? orderTargets : productTargets
    let mapping = heuristicMap(headers, targets)
    let source = 'heuristic'
    let geminiError = null

    if (useGemini && config.geminiApiKey) {
      try {
        const prompt = `You map spreadsheet column headers to a known schema for a restaurant admin migrate tool.
Return ONLY JSON: { "mapping": { "<target_key>": "<exact_header_or_null>" }, "confidence": 0-1, "notes": "..." }

Sheet name: ${name}
Detected kind hint: ${kind}
Source headers (use exact header strings as values): ${JSON.stringify(headers.map((h) => h.header))}
Target keys: ${JSON.stringify(targets)}

Rules:
- Every mapping value must be one of the source headers or null.
- Prefer exact semantic matches (e.g. "Item Name" → product_name or name).
- Do not invent headers.`
        const ai = await callGeminiJson(prompt)
        if (ai?.mapping && typeof ai.mapping === 'object') {
          const headerSet = new Set(headers.map((h) => h.header))
          const cleaned = {}
          for (const key of targets) {
            const val = ai.mapping[key]
            cleaned[key] = typeof val === 'string' && headerSet.has(val) ? val : mapping[key]
          }
          mapping = cleaned
          source = 'gemini'
        }
      } catch (err) {
        geminiError = err.message || 'Gemini mapping failed'
      }
    }

    sheets.push({
      sheetName: name,
      kind,
      headers: headers.map((h) => h.header),
      mapping,
      source,
      geminiError,
      sampleRows: (() => {
        const samples = []
        const max = Math.min(4, ws.actualRowCount || ws.rowCount || 0)
        for (let r = 2; r <= max; r += 1) {
          const row = {}
          headers.forEach((h) => {
            row[h.header] = cellText(ws.getRow(r).getCell(h.index).value)
          })
          samples.push(row)
        }
        return samples
      })(),
    })
  }

  if (!sheets.length) {
    throw new ApiError(400, 'No usable worksheets with headers found')
  }

  return {
    geminiConfigured: Boolean(config.geminiApiKey),
    sheets,
    productTargets,
    orderTargets,
  }
}
