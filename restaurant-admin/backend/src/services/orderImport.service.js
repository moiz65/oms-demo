import ExcelJS from 'exceljs'
import * as catalog from '../models/catalog.model.js'
import { createProduct, listProducts } from './catalog.service.js'
import { createOrder, listOrders } from './order.service.js'
import { ApiError } from '../utils/response.js'
import {
  loadProductLookups,
  writeProductsWorksheet,
} from './productImport.service.js'

const VALID_STATUSES = ['pending', 'received', 'confirmed', 'preparing', 'on_the_way', 'delivered', 'rejected', 'cancelled']
const VALID_PAYMENTS = ['cash', 'card', 'debit', 'credit', 'online', 'Cash', 'Card', 'Online']
const VALID_DELIVERY = ['pickup', 'delivery']
const VALID_SOURCES = ['admin', 'website', 'pos']
const TEMPLATE_DATA_ROWS = 200

const QTY_DROPDOWN_VALUES = Array.from({ length: 20 }, (_, i) => String(i + 1))

/** New line-item template (one product per row). */
export const ORDER_LINE_ITEM_COLUMNS = [
  { key: 'order_group', header: 'order_group', width: 12 },
  { key: 'branch_code', header: 'branch_code', width: 12 },
  { key: 'customer_name', header: 'customer_name', width: 22 },
  { key: 'customer_email', header: 'customer_email', width: 26 },
  { key: 'customer_phone', header: 'customer_phone', width: 16 },
  { key: 'product_name', header: 'product_name', width: 32 },
  { key: 'qty', header: 'qty', width: 8 },
  { key: 'unit_price', header: 'unit_price', width: 12 },
  /** Display-only in Excel: qty × unit_price (import still uses qty + unit_price). */
  { key: 'line_total', header: 'line_total', width: 12 },
  { key: 'status', header: 'status', width: 14 },
  { key: 'payment_method', header: 'payment_method', width: 14 },
  { key: 'delivery_type', header: 'delivery_type', width: 14 },
  { key: 'shipping_fee', header: 'shipping_fee', width: 12 },
  { key: 'notes', header: 'notes', width: 28 },
  { key: 'created_at', header: 'created_at', width: 20 },
  { key: 'source', header: 'source', width: 12 },
  { key: 'branch_name', header: 'branch_name', width: 18 },
]

/** Legacy packed-items template (kept for import compatibility). */
export const ORDER_IMPORT_COLUMNS = [
  { key: 'branch_code', header: 'branch_code', width: 12 },
  { key: 'customer_name', header: 'customer_name', width: 22 },
  { key: 'customer_email', header: 'customer_email', width: 26 },
  { key: 'customer_phone', header: 'customer_phone', width: 16 },
  { key: 'items', header: 'items', width: 44, required: true },
  { key: 'status', header: 'status', width: 14 },
  { key: 'payment_method', header: 'payment_method', width: 14 },
  { key: 'delivery_type', header: 'delivery_type', width: 14 },
  { key: 'shipping_fee', header: 'shipping_fee', width: 12 },
  { key: 'notes', header: 'notes', width: 28 },
  { key: 'created_at', header: 'created_at', width: 20 },
  { key: 'source', header: 'source', width: 12 },
  { key: 'branch_name', header: 'branch_name', width: 18 },
]

function cellText(value) {
  if (value == null) return ''
  if (value instanceof Date && !Number.isNaN(value.getTime())) {
    return value.toISOString()
  }
  if (typeof value === 'object') {
    if (value.text != null) return String(value.text).trim()
    if (value.result != null) return String(value.result).trim()
    if (value.formula != null && value.result != null) return String(value.result).trim()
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

function findByName(list, name) {
  const needle = cellText(name).toLowerCase()
  if (!needle) return null
  return list.find((row) => String(row.name || '').trim().toLowerCase() === needle) || null
}

function productUnitPrice(product) {
  if (product?.discountedPrice != null && Number(product.discountedPrice) > 0) {
    return Number(product.discountedPrice)
  }
  return Number(product?.price) || 0
}

function findBranch(lookups, { code, name, id }) {
  const codeKey = normalizeBranchCode(code)
  if (codeKey) {
    const byCode = lookups.branches.find(
      (b) => normalizeBranchCode(b.code) === codeKey || String(b.code || '').toUpperCase() === codeKey,
    )
    if (byCode) return byCode
  }
  const idRaw = cellText(id)
  if (idRaw) {
    const byId = lookups.branches.find((b) => b.id === idRaw)
    if (byId) return byId
  }
  const nameRaw = cellText(name)
  if (nameRaw && !/^(all|every|any|\*)$/i.test(nameRaw)) {
    const byName = findByName(lookups.branches, nameRaw)
    if (byName) return byName
  }
  return null
}

function parseCreatedAt(value) {
  if (value instanceof Date && !Number.isNaN(value.getTime())) return value
  const raw = cellText(value)
  if (!raw) return null
  if (/^\d+(\.\d+)?$/.test(raw)) {
    const serial = Number(raw)
    if (serial > 20000 && serial < 80000) {
      const utc = Date.UTC(1899, 11, 30) + serial * 86400000
      const d = new Date(utc)
      if (!Number.isNaN(d.getTime())) return d
    }
  }
  const d = new Date(raw)
  return Number.isNaN(d.getTime()) ? null : d
}

function parseOptionalNumber(value) {
  const raw = cellText(value)
  if (!raw) return null
  const n = Number(raw)
  return Number.isFinite(n) ? n : null
}

/**
 * Preferred: Name:qty:price  e.g. Burger:2:500|Fries:1:200
 * Two-part Name:price means qty 1.
 * Also supports: Burger x2 @ 500
 */
function parseItems(value) {
  const raw = cellText(value)
  if (!raw) return []

  const chunks = raw.split(/[|;]+/).map((c) => c.trim()).filter(Boolean)
  const items = []

  for (const chunk of chunks) {
    let name = ''
    let qty = 1
    let price = null

    const xMatch = chunk.match(/^(.*?)\s+x\s*(\d+)\s*(?:@\s*(\d+(?:\.\d+)?))?$/i)
    if (xMatch) {
      name = xMatch[1].replace(/[,]+$/, '').trim()
      qty = Number(xMatch[2]) || 1
      price = xMatch[3] != null && xMatch[3] !== '' ? Number(xMatch[3]) : null
    } else {
      const colonParts = chunk.split(':').map((p) => p.trim())
      if (colonParts.length >= 3) {
        name = colonParts[0]
        qty = Number(colonParts[1]) || 1
        price = Number(colonParts[2])
      } else if (colonParts.length === 2) {
        name = colonParts[0]
        qty = 1
        price = Number(colonParts[1])
      } else {
        name = chunk.replace(/,$/, '').trim()
      }
    }

    if (!name) continue
    if (price != null && !Number.isFinite(price)) price = null
    items.push({
      name,
      qty: Math.max(1, Number(qty) || 1),
      price,
    })
  }

  return items
}

function styleHeaderRow(row) {
  row.font = { bold: true }
  row.fill = {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb: 'FFE8EEF5' },
  }
}

function colLetter(index1Based) {
  let n = index1Based
  let s = ''
  while (n > 0) {
    const rem = (n - 1) % 26
    s = String.fromCharCode(65 + rem) + s
    n = Math.floor((n - 1) / 26)
  }
  return s
}

async function loadLookups({ branchId = null } = {}) {
  const [products, menuProducts, branches] = await Promise.all([
    catalog.findAllProducts(branchId ? { branchId } : {}),
    catalog.findActiveProductsForMenu(branchId ? { branchId } : {}),
    catalog.findAllBranches(),
  ])
  return { products, menuProducts, branches }
}

async function ensureProduct(lookups, createdRelations, { name, price, branchId }) {
  const existing = findByName(lookups.products, name)
  if (existing) return existing

  const created = await createProduct({
    name,
    price: Number(price) || 0,
    stock: -1,
    status: 'active',
    branchId: branchId || null,
  })
  lookups.products.push(created)
  createdRelations.products.push({ id: created.id, name: created.name })
  return created
}

function resolveProductStrict(lookups, name) {
  const product = findByName(lookups.products, name) || findByName(lookups.menuProducts, name)
  if (!product) {
    throw new Error(
      `Unknown product "${name}". Pick a name from the Menu sheet dropdown (download a fresh template).`,
    )
  }
  return product
}

function resolveBranchId(lookups, row, defaultBranchId) {
  const hasExplicit =
    cellText(row.branch_code) || cellText(row.branch_name) || cellText(row.branch_id)
  if (!hasExplicit) {
    return defaultBranchId || null
  }
  if (/^(all|every|any|\*)$/i.test(cellText(row.branch_name) || cellText(row.branch_code))) {
    return null
  }
  const branch = findBranch(lookups, {
    code: row.branch_code,
    name: row.branch_name,
    id: row.branch_id,
  })
  if (!branch) {
    const label =
      cellText(row.branch_code) || cellText(row.branch_name) || cellText(row.branch_id)
    throw new Error(
      `Unknown branch: ${label}. Use a valid branch_code (e.g. 01) from Branches settings.`,
    )
  }
  return branch.id
}

function buildOrderMetaFromRow(row, lookups, defaultBranchId) {
  const statusRaw = cellText(row.status).toLowerCase()
  const status = VALID_STATUSES.includes(statusRaw) ? statusRaw : 'delivered'

  const customerName = cellText(row.customer_name)
  const customerEmail = cellText(row.customer_email)
  const customerPhone = cellText(row.customer_phone)
  const walkIn =
    !customerName || /^(walk[\s-]?in|guest|anonymous)$/i.test(customerName)

  if (!walkIn && !customerEmail && !customerPhone) {
    throw new Error(
      'customer_email or customer_phone is required (or use Walk-in as customer_name)',
    )
  }

  const deliveryRaw = cellText(row.delivery_type).toLowerCase()
  let deliveryType = 'pickup'
  if (['delivery', 'deliver'].includes(deliveryRaw)) deliveryType = 'delivery'
  else if (['pickup', 'pick-up', 'dine_in', 'dine-in', 'takeaway'].includes(deliveryRaw)) {
    deliveryType = 'pickup'
  } else if (deliveryRaw) {
    throw new Error(`Unknown delivery_type: ${deliveryRaw}. Use pickup or delivery.`)
  }

  const shippingFee = parseOptionalNumber(row.shipping_fee)
  const payment = cellText(row.payment_method)
  const notesParts = []
  if (cellText(row.notes)) notesParts.push(cellText(row.notes))
  if (payment) notesParts.push(`Payment: ${payment}`)

  const sourceRaw = cellText(row.source).toLowerCase()
  const source = ['admin', 'pos', 'website'].includes(sourceRaw) ? sourceRaw : 'admin'
  const createdAt = parseCreatedAt(row.created_at)
  const branchId = resolveBranchId(lookups, row, defaultBranchId)

  return {
    customerName: walkIn ? customerName || 'Walk-in Customer' : customerName,
    customerEmail: walkIn ? undefined : customerEmail || undefined,
    customerPhone: customerPhone || undefined,
    walkIn,
    status,
    source: source === 'pos' ? 'admin' : source,
    branchId,
    deliveryType,
    shippingFee: shippingFee == null ? 0 : shippingFee,
    importMode: true,
    notes: notesParts.join('\n') || undefined,
    createdAt: createdAt || undefined,
  }
}

async function mapLegacyRowToPayload(row, lookups, createdRelations, defaultBranchId) {
  const itemsRaw = parseItems(row.items)
  if (!itemsRaw.length) {
    throw new Error('items is required (e.g. Burger:2:500|Fries:1:200)')
  }

  const meta = buildOrderMetaFromRow(row, lookups, defaultBranchId)
  const items = []
  for (const line of itemsRaw) {
    if (line.price == null) {
      throw new Error(
        `Item "${line.name}" is missing a price. Use Name:qty:price (e.g. ${line.name}:1:500).`,
      )
    }
    const product = await ensureProduct(lookups, createdRelations, {
      name: line.name,
      price: line.price,
      branchId: meta.branchId,
    })
    items.push({
      productId: product.id,
      name: product.name,
      qty: line.qty,
      price: line.price,
    })
  }

  return { ...meta, items }
}

function customerIdentityKey(row) {
  const phone = cellText(row.customer_phone).replace(/\s+/g, '')
  const email = cellText(row.customer_email).toLowerCase()
  const name = cellText(row.customer_name).toLowerCase()
  if (phone) return `phone:${phone}`
  if (email) return `email:${email}`
  if (name) return `name:${name}`
  return ''
}

function carryForwardMeta(groupRows) {
  const fields = [
    'order_group',
    'branch_code',
    'branch_name',
    'branch_id',
    'customer_name',
    'customer_email',
    'customer_phone',
    'status',
    'payment_method',
    'delivery_type',
    'shipping_fee',
    'notes',
    'created_at',
    'source',
  ]
  const merged = { ...groupRows[0].raw }
  for (const field of fields) {
    for (const entry of groupRows) {
      const value = entry.raw[field]
      if (value instanceof Date) {
        merged[field] = value
        break
      }
      if (cellText(value) !== '') {
        merged[field] = value
        break
      }
    }
  }
  return merged
}

function groupLineItemRows(entries) {
  const groups = []
  const byOrderGroup = new Map()
  let current = null

  for (const entry of entries) {
    const orderGroup = cellText(entry.raw.order_group)
    if (orderGroup) {
      let group = byOrderGroup.get(orderGroup)
      if (!group) {
        group = {
          label: orderGroup,
          orderGroup,
          customerKey: customerIdentityKey(entry.raw),
          rows: [],
        }
        byOrderGroup.set(orderGroup, group)
        groups.push(group)
      }
      group.rows.push(entry)
      current = group
      continue
    }

    const key = customerIdentityKey(entry.raw)
    if (current && !current.orderGroup && key && current.customerKey === key) {
      current.rows.push(entry)
      continue
    }

    current = {
      label: key || `row-${entry.rowNumber}`,
      orderGroup: '',
      customerKey: key,
      rows: [entry],
    }
    groups.push(current)
  }

  return groups
}

function remapProductName(name, productNameMap = {}) {
  const raw = cellText(name)
  if (!raw) return ''
  if (productNameMap[raw]) return cellText(productNameMap[raw])
  const lower = raw.toLowerCase()
  for (const [from, to] of Object.entries(productNameMap || {})) {
    if (String(from).toLowerCase() === lower) return cellText(to)
  }
  return raw
}

async function resolveProductForImport(
  lookups,
  productName,
  {
    createMissing = false,
    createdRelations = null,
    branchId = null,
    unitPrice = null,
  } = {},
) {
  const existing =
    findByName(lookups.products, productName) || findByName(lookups.menuProducts, productName)
  if (existing) return existing
  if (!createMissing) {
    throw new Error(
      `Unknown product "${productName}". Map it to an existing product, enable create-missing, or add it on the Products sheet.`,
    )
  }
  return ensureProduct(lookups, createdRelations || { products: [] }, {
    name: productName,
    price: unitPrice ?? 0,
    branchId,
  })
}

async function mapLineItemGroupToPayload(
  group,
  lookups,
  defaultBranchId,
  { createMissingProducts = false, createdRelations = null } = {},
) {
  const metaRow = carryForwardMeta(group.rows)
  const meta = buildOrderMetaFromRow(metaRow, lookups, defaultBranchId)
  const items = []

  for (const entry of group.rows) {
    const productName = cellText(entry.raw.product_name)
    if (!productName) {
      throw new Error(`Row ${entry.rowNumber}: product_name is required`)
    }
    const qty = Math.max(1, Number(parseOptionalNumber(entry.raw.qty) ?? 1) || 1)
    let price = parseOptionalNumber(entry.raw.unit_price)
    const product = await resolveProductForImport(lookups, productName, {
      createMissing: createMissingProducts,
      createdRelations,
      branchId: meta.branchId,
      unitPrice: price,
    })
    if (price == null) price = productUnitPrice(product)
    if (!Number.isFinite(price)) {
      throw new Error(`Row ${entry.rowNumber}: unit_price is invalid for "${productName}"`)
    }
    items.push({
      productId: product.id,
      name: product.name,
      qty,
      price,
    })
  }

  if (!items.length) {
    throw new Error('No line items found in this order group')
  }

  return { ...meta, items }
}

function addListsSheet(workbook, branches) {
  const existing = workbook.getWorksheet('Lists')
  if (existing) workbook.removeWorksheet(existing.id)

  const sheet = workbook.addWorksheet('Lists')
  sheet.state = 'hidden'

  const headers = ['status', 'payment_method', 'delivery_type', 'source', 'branch_code', 'qty']
  sheet.addRow(headers)
  styleHeaderRow(sheet.getRow(1))

  const branchCodes = branches
    .map((b) => normalizeBranchCode(b.code) || String(b.code || '').trim())
    .filter(Boolean)

  const maxLen = Math.max(
    VALID_STATUSES.length,
    VALID_PAYMENTS.length,
    VALID_DELIVERY.length,
    VALID_SOURCES.length,
    branchCodes.length,
    QTY_DROPDOWN_VALUES.length,
    1,
  )

  for (let i = 0; i < maxLen; i += 1) {
    sheet.addRow([
      VALID_STATUSES[i] || '',
      VALID_PAYMENTS[i] || '',
      VALID_DELIVERY[i] || '',
      VALID_SOURCES[i] || '',
      branchCodes[i] || '',
      QTY_DROPDOWN_VALUES[i] || '',
    ])
  }

  return {
    status: `Lists!$A$2:$A$${1 + Math.max(VALID_STATUSES.length, 1)}`,
    payment: `Lists!$B$2:$B$${1 + Math.max(VALID_PAYMENTS.length, 1)}`,
    delivery: `Lists!$C$2:$C$${1 + Math.max(VALID_DELIVERY.length, 1)}`,
    source: `Lists!$D$2:$D$${1 + Math.max(VALID_SOURCES.length, 1)}`,
    branch: `Lists!$E$2:$E$${1 + Math.max(branchCodes.length, 1)}`,
    qty: `Lists!$F$2:$F$${1 + Math.max(QTY_DROPDOWN_VALUES.length, 1)}`,
  }
}

/**
 * Products sheet drives order product_name dropdowns + unit_price VLOOKUP.
 * Falls back to a slim Menu sheet only when Products cannot be written.
 */
async function addProductsLookupSheet(workbook, products, branchId = null) {
  const lookups = await loadProductLookups()
  const list = Array.isArray(products)
    ? products
    : await listProducts(branchId ? { branchId } : {})

  // Prefer active/out_of_stock for dropdowns; fall back to full list
  const preferred = (list || []).filter((p) => {
    const status = String(p.status || 'active').toLowerCase()
    return status === 'active' || status === 'out_of_stock'
  })
  const rows = preferred.length ? preferred : list || []

  return writeProductsWorksheet(workbook, {
    products: rows,
    lookups,
    sheetName: 'Products',
    spareRows: 500,
  })
}

function addLineItemExamplesSheet(workbook, branches, sampleProductNames = []) {
  const sheet = workbook.addWorksheet('Examples')
  sheet.addRow(ORDER_LINE_ITEM_COLUMNS.map((c) => c.header))
  styleHeaderRow(sheet.getRow(1))
  ORDER_LINE_ITEM_COLUMNS.forEach((col, i) => {
    sheet.getColumn(i + 1).width = col.width
  })

  const byCode = Object.fromEntries(
    branches.map((b) => [normalizeBranchCode(b.code) || String(b.code || ''), b]),
  )
  const b01 = byCode['01'] || branches[0]
  const codeA = normalizeBranchCode(b01?.code) || '01'
  const nameA = b01?.name || 'Branch A'
  const p1 = sampleProductNames[0] || 'Chicken Burger'
  const p2 = sampleProductNames[1] || 'Fries'
  const p3 = sampleProductNames[2] || 'Drink'

  // Same customer, four lines, one order via order_group A
  // Columns: … product, qty, unit_price, line_total, status, …
  const samples = [
    ['A', codeA, 'User X', 'userx@example.com', '03001234567', p1, 1, 450, 450, 'delivered', 'cash', 'pickup', '', 'Table 4', '', 'admin', nameA],
    ['A', codeA, 'User X', 'userx@example.com', '03001234567', p2, 1, 150, 150, '', '', '', '', '', '', '', ''],
    ['A', codeA, 'User X', 'userx@example.com', '03001234567', p3, 2, 120, 240, '', '', '', '', '', '', '', ''],
    ['B', codeA, 'Walk-in', '', '', p1, 1, 450, 450, 'delivered', 'card', 'pickup', '', 'Counter', '', 'admin', nameA],
  ]
  samples.forEach((row) => sheet.addRow(row))

  sheet.addRow([])
  sheet.addRow(['Notes'])
  sheet.addRow(['- Fill the Orders sheet. Import reads Orders only; Products + Lists power dropdowns.'])
  sheet.addRow(['- One row = one menu item. Same order_group (e.g. A) = one order with many items.'])
  sheet.addRow(['- Or leave order_group blank and stack consecutive rows for the same phone/email/name.'])
  sheet.addRow(['- product_name + qty use dropdowns. unit_price auto-fills; line_total = qty × unit_price.'])
  sheet.addRow(['- Download a fresh template (or data pack) whenever the menu changes.'])
  sheet.addRow(['- Legacy files with a packed "items" column (Name:qty:price|…) still import.'])
}

export function applyOrderSheetValidations(sheet, lists, productsLookup, _productCol, endRow) {
  const colIndex = Object.fromEntries(
    ORDER_LINE_ITEM_COLUMNS.map((c, i) => [c.key, i + 1]),
  )

  const addList = (key, formulae, { strict = true, promptTitle, prompt } = {}) => {
    const col = colIndex[key]
    if (!col || !formulae) return
    const letter = colLetter(col)
    sheet.dataValidations.add(`${letter}2:${letter}${endRow}`, {
      type: 'list',
      allowBlank: true,
      formulae: [formulae],
      showErrorMessage: strict,
      errorTitle: 'Invalid value',
      error: 'Please choose a value from the dropdown list.',
      showInputMessage: Boolean(promptTitle || prompt),
      promptTitle: promptTitle || undefined,
      prompt: prompt || undefined,
    })
  }

  addList('product_name', productsLookup.productRange, {
    promptTitle: 'Product',
    prompt: 'Pick a product from the Products sheet list.',
  })
  addList('qty', lists.qty, {
    // Allow typing qty > 20 (e.g. 25) without blocking
    strict: false,
    promptTitle: 'Quantity',
    prompt: 'Pick 1–20 or type any number. line_total multiplies qty × unit_price.',
  })
  addList('status', lists.status)
  addList('payment_method', lists.payment)
  addList('delivery_type', lists.delivery)
  addList('source', lists.source)
  addList('branch_code', lists.branch)

  const productLetter = colLetter(colIndex.product_name)
  const priceLetter = colLetter(colIndex.unit_price)
  const qtyLetter = colLetter(colIndex.qty)
  const totalLetter = colIndex.line_total ? colLetter(colIndex.line_total) : null
  // Products!A:F → price=5, discounted_price=6; prefer sale price when set
  const priceCol = productsLookup.priceColumnIndex || 5
  const saleCol = productsLookup.discountedColumnIndex || 6
  const range = productsLookup.lookupRange

  for (let row = 2; row <= endRow; row += 1) {
    const qtyCell = sheet.getCell(`${qtyLetter}${row}`)
    // Keep existing qty on export rows; only default blank template cells to 1
    if (qtyCell.value == null || qtyCell.value === '') {
      qtyCell.value = 1
    }

    const priceCell = sheet.getCell(`${priceLetter}${row}`)
    if (priceCell.value == null || priceCell.value === '') {
      priceCell.value = {
        formula: `IF(${productLetter}${row}="","",IFERROR(IF(VLOOKUP(${productLetter}${row},${range},${saleCol},FALSE)="",VLOOKUP(${productLetter}${row},${range},${priceCol},FALSE),VLOOKUP(${productLetter}${row},${range},${saleCol},FALSE)),""))`,
      }
    }

    if (totalLetter) {
      const totalCell = sheet.getCell(`${totalLetter}${row}`)
      totalCell.value = {
        formula: `IF(OR(${productLetter}${row}="",${qtyLetter}${row}="",${priceLetter}${row}=""),"",${qtyLetter}${row}*${priceLetter}${row})`,
      }
      totalCell.protection = { locked: true }
    }
  }

  sheet.views = [{ state: 'frozen', ySplit: 1, activeCell: 'A2' }]
  sheet.autoFilter = {
    from: { row: 1, column: 1 },
    to: { row: endRow, column: ORDER_LINE_ITEM_COLUMNS.length },
  }
}

export { addListsSheet }

export async function buildOrderTemplateWorkbook({
  includeExamples = true,
  branchId = null,
} = {}) {
  const lookups = await loadLookups({ branchId })
  const workbook = new ExcelJS.Workbook()
  workbook.creator = 'Restaurant Admin'
  workbook.created = new Date()

  const lists = addListsSheet(workbook, lookups.branches)
  const productsLookup = await addProductsLookupSheet(
    workbook,
    lookups.menuProducts,
    branchId,
  )

  const sheet = workbook.addWorksheet('Orders')
  sheet.addRow(ORDER_LINE_ITEM_COLUMNS.map((c) => c.header))
  styleHeaderRow(sheet.getRow(1))
  ORDER_LINE_ITEM_COLUMNS.forEach((col, i) => {
    sheet.getColumn(i + 1).width = col.width
  })

  const endRow = 1 + TEMPLATE_DATA_ROWS
  const productCol = ORDER_LINE_ITEM_COLUMNS.findIndex((c) => c.key === 'product_name') + 1
  applyOrderSheetValidations(sheet, lists, productsLookup, productCol, endRow)

  if (includeExamples) {
    addLineItemExamplesSheet(
      workbook,
      lookups.branches,
      lookups.menuProducts.slice(0, 3).map((p) => p.name),
    )
  }

  // Keep Orders as the first visible editing sheet
  workbook.views = [{ activeTab: workbook.worksheets.findIndex((ws) => ws.name === 'Orders') }]

  return workbook.xlsx.writeBuffer()
}

export async function buildOrderExportWorkbook({ branchId = null } = {}) {
  const [orders, lookups] = await Promise.all([
    listOrders({ branchId: branchId || undefined }),
    loadLookups({ branchId }),
  ])
  const workbook = new ExcelJS.Workbook()
  const lists = addListsSheet(workbook, lookups.branches)
  const productsLookup = await addProductsLookupSheet(
    workbook,
    lookups.menuProducts,
    branchId,
  )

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
    const lines = Array.isArray(order.items) && order.items.length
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

  const endRow = Math.max(2, sheet.rowCount + TEMPLATE_DATA_ROWS)
  const productCol = ORDER_LINE_ITEM_COLUMNS.findIndex((c) => c.key === 'product_name') + 1
  applyOrderSheetValidations(sheet, lists, productsLookup, productCol, endRow)

  addLineItemExamplesSheet(
    workbook,
    lookups.branches,
    lookups.menuProducts.slice(0, 3).map((p) => p.name),
  )

  return workbook.xlsx.writeBuffer()
}

function readSheetRows(sheet, headerMap) {
  const entries = []
  const rowCount = sheet.actualRowCount || sheet.rowCount || 0
  for (let rowNumber = 2; rowNumber <= rowCount; rowNumber += 1) {
    const excelRow = sheet.getRow(rowNumber)
    const raw = {}
    let hasAny = false
    Object.entries(headerMap).forEach(([col, key]) => {
      const cell = excelRow.getCell(Number(col))
      const value = cell.value instanceof Date ? cell.value : cellText(cell.value)
      raw[key] = value
      if (value !== '' && value != null) hasAny = true
    })
    if (!hasAny) continue
    if (/^notes?$/i.test(cellText(raw.branch_code) || cellText(raw.product_name) || cellText(raw.items))) {
      continue
    }
    entries.push({ rowNumber, raw })
  }
  return entries
}

function findOrdersSheet(workbook) {
  return (
    workbook.getWorksheet('Orders') ||
    workbook.worksheets.find((ws) => {
      const name = String(ws.name || '').toLowerCase()
      if (
        ['examples', 'menu', 'lists', 'products', 'guide', 'examples_products', 'examples_orders'].includes(
          name,
        )
      ) {
        return false
      }
      const headers = []
      ws.getRow(1).eachCell((cell) => headers.push(normalizeHeader(cell.value)))
      return (
        headers.includes('items') ||
        headers.includes('product_name') ||
        headers.includes('customer_name')
      )
    }) ||
    workbook.worksheets[0]
  )
}

function buildHeaderMap(sheet) {
  const headerMap = {}
  sheet.getRow(1).eachCell((cell, colNumber) => {
    const key = normalizeHeader(cell.value)
    if (key) headerMap[colNumber] = key
  })
  return headerMap
}

/**
 * Dry-run parse of an Orders sheet (no DB writes).
 */
export async function previewOrdersFromExcel(
  buffer,
  { defaultBranchId = null, productNameMap = {} } = {},
) {
  if (!buffer?.length) throw new ApiError(400, 'Excel file is required')
  const workbook = new ExcelJS.Workbook()
  await workbook.xlsx.load(buffer)
  const sheet = findOrdersSheet(workbook)
  if (
    !sheet ||
    ['examples', 'menu', 'lists', 'products', 'guide', 'examples_products', 'examples_orders'].includes(
      String(sheet.name || '').toLowerCase(),
    )
  ) {
    return {
      found: false,
      lineRows: 0,
      orderGroups: 0,
      unknownProducts: [],
      issues: [],
      mode: null,
    }
  }

  const headerMap = buildHeaderMap(sheet)
  const headers = Object.values(headerMap)
  const isLineItemMode = headers.includes('product_name')
  const isLegacyMode = headers.includes('items') && !isLineItemMode
  if (!isLineItemMode && !isLegacyMode) {
    return {
      found: true,
      lineRows: 0,
      orderGroups: 0,
      unknownProducts: [],
      issues: [{ message: 'Orders sheet missing product_name or items column' }],
      mode: null,
    }
  }

  const lookups = await loadLookups({ branchId: defaultBranchId })
  const entries = readSheetRows(sheet, headerMap)
  const issues = []
  const unknownMap = new Map()

  const suggestFor = (name) => {
    const needle = name.toLowerCase()
    const pool = [...(lookups.menuProducts || []), ...(lookups.products || [])]
    const seen = new Set()
    const suggestions = []
    for (const p of pool) {
      const n = String(p.name || '').trim()
      if (!n || seen.has(n.toLowerCase())) continue
      const hay = n.toLowerCase()
      if (hay === needle || hay.includes(needle) || needle.includes(hay)) {
        seen.add(hay)
        suggestions.push(n)
      }
      if (suggestions.length >= 5) break
    }
    return suggestions
  }

  if (isLegacyMode) {
    for (const entry of entries) {
      try {
        const lines = parseItems(entry.raw.items)
        if (!lines.length) issues.push({ row: entry.rowNumber, message: 'No items parsed' })
      } catch (err) {
        issues.push({ row: entry.rowNumber, message: err.message || 'Invalid legacy row' })
      }
    }
    return {
      found: true,
      mode: 'legacy_items',
      lineRows: entries.length,
      orderGroups: entries.length,
      unknownProducts: [],
      issues: issues.slice(0, 50),
      catalogProductNames: (lookups.menuProducts || [])
        .map((p) => p.name)
        .filter(Boolean)
        .slice(0, 500),
    }
  }

  const lineEntries = entries
    .filter((entry) => cellText(entry.raw.product_name) || cellText(entry.raw.order_group))
    .map((entry) => ({
      ...entry,
      raw: {
        ...entry.raw,
        product_name: remapProductName(entry.raw.product_name, productNameMap),
      },
    }))
  const groups = groupLineItemRows(lineEntries)

  for (const group of groups) {
    try {
      buildOrderMetaFromRow(carryForwardMeta(group.rows), lookups, defaultBranchId)
    } catch (err) {
      issues.push({
        rows: group.rows.map((r) => r.rowNumber),
        message: err.message || 'Invalid order group',
      })
    }
    for (const entry of group.rows) {
      const name = cellText(entry.raw.product_name)
      if (!name) continue
      const known =
        findByName(lookups.products, name) || findByName(lookups.menuProducts, name)
      if (!known) {
        const cur = unknownMap.get(name) || {
          name,
          rows: [],
          sampleUnitPrice: null,
          suggestions: suggestFor(name),
        }
        cur.rows.push(entry.rowNumber)
        if (cur.sampleUnitPrice == null) {
          cur.sampleUnitPrice = parseOptionalNumber(entry.raw.unit_price)
        }
        unknownMap.set(name, cur)
      }
    }
  }

  return {
    found: true,
    mode: 'line_item',
    lineRows: lineEntries.length,
    orderGroups: groups.length,
    unknownProducts: [...unknownMap.values()],
    issues: issues.slice(0, 50),
    catalogProductNames: (lookups.menuProducts || [])
      .map((p) => p.name)
      .filter(Boolean)
      .slice(0, 500),
  }
}

export async function importOrdersFromExcel(
  buffer,
  {
    defaultBranchId = null,
    createMissingProducts = false,
    productNameMap = {},
  } = {},
) {
  if (!buffer?.length) throw new ApiError(400, 'Excel file is required')

  const workbook = new ExcelJS.Workbook()
  await workbook.xlsx.load(buffer)
  const sheet = findOrdersSheet(workbook)

  if (
    !sheet ||
    ['examples', 'menu', 'lists', 'products', 'guide', 'examples_products', 'examples_orders'].includes(
      String(sheet.name || '').toLowerCase(),
    )
  ) {
    throw new ApiError(400, 'No Orders worksheet found in Excel file')
  }

  const headerMap = buildHeaderMap(sheet)

  const headers = Object.values(headerMap)
  const isLineItemMode = headers.includes('product_name')
  const isLegacyMode = headers.includes('items') && !isLineItemMode

  if (!isLineItemMode && !isLegacyMode) {
    throw new ApiError(
      400,
      'Excel must include a "product_name" column (new template) or an "items" column (legacy).',
    )
  }

  const lookups = await loadLookups({ branchId: defaultBranchId })
  if (defaultBranchId && !lookups.branches.some((b) => b.id === defaultBranchId)) {
    throw new ApiError(400, 'Selected branch was not found')
  }

  const created = []
  const errors = []
  const createdRelations = { products: [] }
  const entries = readSheetRows(sheet, headerMap).map((entry) => ({
    ...entry,
    raw: {
      ...entry.raw,
      product_name: remapProductName(entry.raw.product_name, productNameMap),
    },
  }))

  if (isLegacyMode) {
    for (const entry of entries) {
      try {
        const payload = await mapLegacyRowToPayload(
          entry.raw,
          lookups,
          createdRelations,
          defaultBranchId,
        )
        const order = await createOrder(payload)
        created.push({
          row: entry.rowNumber,
          id: order.id,
          status: order.status,
          total: order.total,
          shippingFee: order.shippingFee,
          branchId: order.branchId,
          customerName: order.customerName,
        })
      } catch (err) {
        errors.push({ row: entry.rowNumber, message: err.message || 'Failed to import row' })
      }
    }
  } else {
    const lineEntries = entries.filter(
      (entry) => cellText(entry.raw.product_name) || cellText(entry.raw.order_group),
    )
    const groups = groupLineItemRows(lineEntries)

    for (const group of groups) {
      const rowLabel = group.rows.map((r) => r.rowNumber).join(',')
      try {
        if (!group.rows.some((r) => cellText(r.raw.product_name))) {
          throw new Error('No product_name rows in this order group')
        }
        const payload = await mapLineItemGroupToPayload(group, lookups, defaultBranchId, {
          createMissingProducts,
          createdRelations,
        })
        const order = await createOrder(payload)
        created.push({
          row: group.rows[0].rowNumber,
          rows: rowLabel,
          group: group.orderGroup || group.label,
          id: order.id,
          status: order.status,
          total: order.total,
          shippingFee: order.shippingFee,
          branchId: order.branchId,
          customerName: order.customerName,
          itemCount: payload.items.length,
        })
      } catch (err) {
        errors.push({
          row: group.rows[0]?.rowNumber || rowLabel,
          group: group.orderGroup || group.label,
          message: err.message || 'Failed to import order group',
        })
      }
    }
  }

  return {
    summary: {
      created: created.length,
      updated: 0,
      failed: errors.length,
      total: created.length + errors.length,
      relationsCreated: createdRelations.products.length,
      mode: isLineItemMode ? 'line_item' : 'legacy_items',
    },
    created,
    updated: [],
    errors,
    createdRelations,
  }
}
