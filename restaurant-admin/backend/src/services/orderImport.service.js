import ExcelJS from 'exceljs'
import * as catalog from '../models/catalog.model.js'
import { createProduct } from './catalog.service.js'
import { createOrder, listOrders } from './order.service.js'
import { ApiError } from '../utils/response.js'

const VALID_STATUSES = ['pending', 'confirmed', 'preparing', 'delivered', 'rejected', 'cancelled']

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
 * Two-part Name:price means qty 1 (not qty=price — that caused wrong totals).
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
        // name:price (qty defaults to 1) — never treat the number as quantity alone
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

function formatItemsForExport(items = []) {
  return (items || [])
    .map((item) => {
      const name = String(item.name || '').trim() || 'Item'
      const qty = Number(item.qty) || 1
      const price = Number(item.price) || 0
      return `${name}:${qty}:${price}`
    })
    .join('|')
}

function styleHeaderRow(row) {
  row.font = { bold: true }
  row.fill = {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb: 'FFE8EEF5' },
  }
}

async function loadLookups() {
  const [products, branches] = await Promise.all([
    catalog.findAllProducts({}),
    catalog.findAllBranches(),
  ])
  return { products, branches }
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

async function mapRowToPayload(row, lookups, createdRelations, defaultBranchId) {
  const itemsRaw = parseItems(row.items)
  if (!itemsRaw.length) {
    throw new Error('items is required (e.g. Burger:2:500|Fries:1:200)')
  }

  const branchId = resolveBranchId(lookups, row, defaultBranchId)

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
      branchId,
    })
    items.push({
      productId: product.id,
      name: product.name,
      qty: line.qty,
      price: line.price,
    })
  }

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

  // Blank delivery_type = pickup so we never invent the ₹100 delivery fee.
  const deliveryRaw = cellText(row.delivery_type).toLowerCase()
  let deliveryType = 'pickup'
  if (['delivery', 'deliver'].includes(deliveryRaw)) deliveryType = 'delivery'
  else if (['pickup', 'pick-up', 'dine_in', 'dine-in', 'takeaway'].includes(deliveryRaw)) {
    deliveryType = deliveryRaw.startsWith('dine') ? 'pickup' : 'pickup'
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

  return {
    customerName: walkIn ? customerName || 'Walk-in Customer' : customerName,
    customerEmail: walkIn ? undefined : customerEmail || undefined,
    customerPhone: customerPhone || undefined,
    walkIn,
    items,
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

function addExamplesSheet(workbook, branches) {
  const sheet = workbook.addWorksheet('Examples')
  sheet.addRow(ORDER_IMPORT_COLUMNS.map((c) => c.header))
  styleHeaderRow(sheet.getRow(1))
  ORDER_IMPORT_COLUMNS.forEach((col, i) => {
    sheet.getColumn(i + 1).width = col.width
  })

  const byCode = Object.fromEntries(
    branches.map((b) => [normalizeBranchCode(b.code) || String(b.code || ''), b]),
  )
  const b01 = byCode['01'] || branches[0]
  const b02 = byCode['02'] || branches[1] || branches[0]
  const codeA = normalizeBranchCode(b01?.code) || '01'
  const codeB = normalizeBranchCode(b02?.code) || '02'
  const nameA = b01?.name || 'Branch A'
  const nameB = b02?.name || 'Branch B'

  const samples = [
    // 1. Walk-in pickup, blank status → delivered, no shipping
    [codeA, 'Walk-in', '', '', 'Chicken Burger:1:450', '', 'cash', 'pickup', '', 'Counter sale', '', 'admin', nameA],
    // 2. Named customer delivery with explicit shipping
    [codeA, 'Ali Khan', 'ali@example.com', '03001234567', 'Biryani:2:650|Raita:1:80', 'delivered', 'card', 'delivery', '100', 'Evening delivery', '2026-03-01T18:30:00', 'admin', nameA],
    // 3. Delivery but shipping_fee blank → 0 fee (no auto ₹100)
    [codeB, 'Sara Ahmed', 'sara@example.com', '03007654321', 'Zinger:1:500', 'delivered', 'cash', 'delivery', '', 'No shipping charged', '', 'admin', nameB],
    // 4. Pending order other branch
    [codeB, 'Walk-in', '', '03001112233', 'Fries:2:150|Drink:1:120', 'pending', 'cash', 'pickup', '0', '', '', 'admin', nameB],
    // 5. Multi-item marked website source (import still allowed when branch closed)
    [codeA, 'Guest', '', '', 'Pizza:1:1200|Garlic Bread:1:250', 'delivered', 'online', 'pickup', '', 'Paid online', '', 'website', nameA],
  ]
  samples.forEach((row) => sheet.addRow(row))

  sheet.addRow([])
  sheet.addRow(['Notes'])
  sheet.addRow(['- Import reads the "Orders" sheet only. This Examples sheet is guidance.'])
  sheet.addRow(['- branch_code is preferred (2-digit). Falls back to selected branch in admin if blank.'])
  sheet.addRow(['- Blank status → delivered. Blank delivery_type → pickup (no delivery fee).'])
  sheet.addRow(['- shipping_fee is only added when you type a number. Blank never invents ₹100.'])
  sheet.addRow(['- items format: Name:qty:price separated by |'])
}

export async function buildOrderTemplateWorkbook({ includeExamples = true } = {}) {
  const lookups = await loadLookups()
  const workbook = new ExcelJS.Workbook()
  const sheet = workbook.addWorksheet('Orders')
  sheet.addRow(ORDER_IMPORT_COLUMNS.map((c) => c.header))
  styleHeaderRow(sheet.getRow(1))
  ORDER_IMPORT_COLUMNS.forEach((col, i) => {
    sheet.getColumn(i + 1).width = col.width
  })
  if (includeExamples) addExamplesSheet(workbook, lookups.branches)
  return workbook.xlsx.writeBuffer()
}

export async function buildOrderExportWorkbook({ branchId = null } = {}) {
  const [orders, lookups] = await Promise.all([
    listOrders({ branchId: branchId || undefined }),
    loadLookups(),
  ])
  const workbook = new ExcelJS.Workbook()
  const sheet = workbook.addWorksheet('Orders')
  sheet.addRow(ORDER_IMPORT_COLUMNS.map((c) => c.header))
  styleHeaderRow(sheet.getRow(1))
  ORDER_IMPORT_COLUMNS.forEach((col, i) => {
    sheet.getColumn(i + 1).width = col.width
  })

  for (const order of orders) {
    const branch = lookups.branches.find((b) => b.id === order.branchId) || null
    const paymentMatch = String(order.notes || '').match(/Payment:\s*([^\n]+)/i)
    sheet.addRow([
      branch ? normalizeBranchCode(branch.code) || branch.code || '' : '',
      order.customerName || '',
      order.customerEmail || '',
      order.customerPhone || '',
      formatItemsForExport(order.items),
      order.status || 'delivered',
      paymentMatch?.[1]?.trim() || '',
      order.deliveryType || '',
      order.shippingFee != null ? Number(order.shippingFee) : '',
      order.notes || '',
      order.createdAt ? new Date(order.createdAt).toISOString() : '',
      order.source || 'admin',
      branch?.name || '',
    ])
  }

  addExamplesSheet(workbook, lookups.branches)
  return workbook.xlsx.writeBuffer()
}

export async function importOrdersFromExcel(buffer, { defaultBranchId = null } = {}) {
  if (!buffer?.length) throw new ApiError(400, 'Excel file is required')

  const workbook = new ExcelJS.Workbook()
  await workbook.xlsx.load(buffer)
  const sheet =
    workbook.getWorksheet('Orders') ||
    workbook.worksheets.find((ws) => {
      if (String(ws.name || '').toLowerCase() === 'examples') return false
      const headers = []
      ws.getRow(1).eachCell((cell) => headers.push(normalizeHeader(cell.value)))
      return headers.includes('items') || headers.includes('customer_name')
    }) ||
    workbook.worksheets[0]

  if (!sheet || String(sheet.name || '').toLowerCase() === 'examples') {
    throw new ApiError(400, 'No Orders worksheet found in Excel file')
  }

  const headerRow = sheet.getRow(1)
  const headerMap = {}
  headerRow.eachCell((cell, colNumber) => {
    const key = normalizeHeader(cell.value)
    if (key) headerMap[colNumber] = key
  })

  if (!Object.values(headerMap).includes('items')) {
    throw new ApiError(400, 'Excel must include an "items" column header in the first row')
  }

  const lookups = await loadLookups()
  if (defaultBranchId && !lookups.branches.some((b) => b.id === defaultBranchId)) {
    throw new ApiError(400, 'Selected branch was not found')
  }

  const created = []
  const errors = []
  const createdRelations = { products: [] }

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
    // Skip example-looking note rows
    if (/^notes?$/i.test(cellText(raw.branch_code) || cellText(raw.items))) continue

    try {
      const payload = await mapRowToPayload(raw, lookups, createdRelations, defaultBranchId)
      const order = await createOrder(payload)
      created.push({
        row: rowNumber,
        id: order.id,
        status: order.status,
        total: order.total,
        shippingFee: order.shippingFee,
        branchId: order.branchId,
        customerName: order.customerName,
      })
    } catch (err) {
      errors.push({ row: rowNumber, message: err.message || 'Failed to import row' })
    }
  }

  return {
    summary: {
      created: created.length,
      updated: 0,
      failed: errors.length,
      total: created.length + errors.length,
      relationsCreated: createdRelations.products.length,
    },
    created,
    updated: [],
    errors,
    createdRelations,
  }
}
