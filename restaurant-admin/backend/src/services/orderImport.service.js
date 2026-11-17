import ExcelJS from 'exceljs'
import * as catalog from '../models/catalog.model.js'
import { createProduct } from './catalog.service.js'
import { createOrder, listOrders } from './order.service.js'
import { ApiError } from '../utils/response.js'

const VALID_STATUSES = ['pending', 'confirmed', 'preparing', 'delivered', 'rejected', 'cancelled']

export const ORDER_IMPORT_COLUMNS = [
  { key: 'customer_name', header: 'customer_name', width: 22 },
  { key: 'customer_email', header: 'customer_email', width: 26 },
  { key: 'customer_phone', header: 'customer_phone', width: 16 },
  { key: 'items', header: 'items', width: 44, required: true },
  { key: 'status', header: 'status', width: 14 },
  { key: 'branch_name', header: 'branch_name', width: 18 },
  { key: 'payment_method', header: 'payment_method', width: 14 },
  { key: 'delivery_type', header: 'delivery_type', width: 14 },
  { key: 'notes', header: 'notes', width: 28 },
  { key: 'created_at', header: 'created_at', width: 20 },
  { key: 'source', header: 'source', width: 12 },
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

function findByName(list, name) {
  const needle = cellText(name).toLowerCase()
  if (!needle) return null
  return list.find((row) => String(row.name || '').trim().toLowerCase() === needle) || null
}

function parseCreatedAt(value) {
  if (value instanceof Date && !Number.isNaN(value.getTime())) return value
  const raw = cellText(value)
  if (!raw) return null
  // Excel serial date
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

/**
 * items column formats:
 * - Burger:2:500|Fries:1:200
 * - Burger x2 @ 500; Fries x1 @ 200
 * - Burger, Fries (qty 1, price 0 → product lookup / create)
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

    const colonParts = chunk.split(':').map((p) => p.trim())
    if (colonParts.length >= 2 && !/@|\sx\s?\d/i.test(chunk)) {
      name = colonParts[0]
      if (colonParts.length === 2) {
        const n = Number(colonParts[1])
        if (Number.isFinite(n) && n > 0 && n < 1000 && !colonParts[1].includes('.')) {
          qty = n
        } else {
          price = n
        }
      } else {
        qty = Number(colonParts[1]) || 1
        price = Number(colonParts[2])
      }
    } else {
      const atMatch = chunk.match(/^(.*?)\s*(?:x\s*)?(\d+(?:\.\d+)?)\s*(?:@|for)?\s*(\d+(?:\.\d+)?)?$/i)
      const xMatch = chunk.match(/^(.*?)\s+x\s*(\d+)\s*(?:@\s*(\d+(?:\.\d+)?))?$/i)
      const m = xMatch || atMatch
      if (m) {
        name = m[1].replace(/[,]+$/, '').trim()
        qty = Number(m[2]) || 1
        price = m[3] != null && m[3] !== '' ? Number(m[3]) : null
      } else {
        name = chunk.replace(/,$/, '').trim()
      }
    }

    if (!name) continue
    items.push({
      name,
      qty: Math.max(1, Number(qty) || 1),
      price: price != null && Number.isFinite(price) ? price : null,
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

async function ensureProduct(lookups, createdRelations, { name, price }) {
  const existing = findByName(lookups.products, name)
  if (existing) return existing

  const created = await createProduct({
    name,
    price: Number(price) || 0,
    stock: -1,
    status: 'active',
    branchId: null,
  })
  lookups.products.push(created)
  createdRelations.products.push({ id: created.id, name: created.name })
  return created
}

async function resolveBranchId(lookups, branchRaw) {
  const raw = cellText(branchRaw)
  if (!raw || /^(all|every|any|\*)$/i.test(raw)) return null
  const byId = lookups.branches.find((b) => b.id === raw)
  const byName = findByName(lookups.branches, raw)
  const branch = byId || byName
  if (!branch) {
    throw new Error(
      `Unknown branch: ${raw}. Create the branch in admin first (branches are not auto-created).`,
    )
  }
  return branch.id
}

async function mapRowToPayload(row, lookups, createdRelations) {
  const itemsRaw = parseItems(row.items)
  if (!itemsRaw.length) throw new Error('items is required (e.g. Burger:2:500|Fries:1:200)')

  const items = []
  for (const line of itemsRaw) {
    const product = await ensureProduct(lookups, createdRelations, {
      name: line.name,
      price: line.price,
    })
    const unitPrice =
      line.price != null && Number.isFinite(line.price)
        ? line.price
        : Number(product.discountedPrice ?? product.price ?? 0)
    items.push({
      productId: product.id,
      name: product.name,
      qty: line.qty,
      price: unitPrice,
    })
  }

  const statusRaw = cellText(row.status).toLowerCase()
  const status = VALID_STATUSES.includes(statusRaw) ? statusRaw : 'delivered'

  const customerName = cellText(row.customer_name)
  const customerEmail = cellText(row.customer_email)
  const customerPhone = cellText(row.customer_phone)
  const walkIn =
    !customerName ||
    /^(walk[\s-]?in|guest|anonymous)$/i.test(customerName)

  if (!walkIn && !customerEmail && !customerPhone) {
    throw new Error('customer_email or customer_phone is required (or use Walk-in as customer_name)')
  }

  const deliveryRaw = cellText(row.delivery_type).toLowerCase()
  const deliveryType = ['pickup', 'delivery', 'dine_in', 'dine-in'].includes(deliveryRaw)
    ? deliveryRaw.replace('-', '_')
    : 'delivery'

  const payment = cellText(row.payment_method)
  const notesParts = []
  if (cellText(row.notes)) notesParts.push(cellText(row.notes))
  if (payment) notesParts.push(`Payment: ${payment}`)

  const sourceRaw = cellText(row.source).toLowerCase()
  const source = ['admin', 'pos', 'website'].includes(sourceRaw) ? sourceRaw : 'admin'

  const createdAt = parseCreatedAt(row.created_at)
  const branchId = await resolveBranchId(lookups, row.branch_name)

  return {
    customerName: walkIn ? customerName || 'Walk-in Customer' : customerName,
    customerEmail: walkIn ? undefined : customerEmail || undefined,
    customerPhone: customerPhone || undefined,
    walkIn,
    items,
    status,
    source: source === 'pos' ? 'admin' : source,
    branchId,
    deliveryType: deliveryType === 'dine_in' ? 'pickup' : deliveryType,
    notes: notesParts.join('\n') || undefined,
    createdAt: createdAt || undefined,
  }
}

export async function buildOrderTemplateWorkbook() {
  const workbook = new ExcelJS.Workbook()
  const sheet = workbook.addWorksheet('Orders')
  sheet.addRow(ORDER_IMPORT_COLUMNS.map((c) => c.header))
  styleHeaderRow(sheet.getRow(1))
  ORDER_IMPORT_COLUMNS.forEach((col, i) => {
    sheet.getColumn(i + 1).width = col.width
  })
  return workbook.xlsx.writeBuffer()
}

export async function buildOrderExportWorkbook() {
  const [orders, lookups] = await Promise.all([listOrders({}), loadLookups()])
  const workbook = new ExcelJS.Workbook()
  const sheet = workbook.addWorksheet('Orders')
  sheet.addRow(ORDER_IMPORT_COLUMNS.map((c) => c.header))
  styleHeaderRow(sheet.getRow(1))
  ORDER_IMPORT_COLUMNS.forEach((col, i) => {
    sheet.getColumn(i + 1).width = col.width
  })

  for (const order of orders) {
    const branch =
      lookups.branches.find((b) => b.id === order.branchId) || null
    sheet.addRow([
      order.customerName || '',
      order.customerEmail || '',
      order.customerPhone || '',
      formatItemsForExport(order.items),
      order.status || 'delivered',
      branch?.name || '',
      '',
      order.deliveryType || '',
      order.notes || '',
      order.createdAt ? new Date(order.createdAt).toISOString() : '',
      order.source || 'admin',
    ])
  }

  return workbook.xlsx.writeBuffer()
}

export async function importOrdersFromExcel(buffer) {
  if (!buffer?.length) throw new ApiError(400, 'Excel file is required')

  const workbook = new ExcelJS.Workbook()
  await workbook.xlsx.load(buffer)
  const sheet =
    workbook.getWorksheet('Orders') ||
    workbook.worksheets.find((ws) => {
      const headers = []
      ws.getRow(1).eachCell((cell) => headers.push(normalizeHeader(cell.value)))
      return headers.includes('items') || headers.includes('customer_name')
    }) ||
    workbook.worksheets[0]

  if (!sheet) throw new ApiError(400, 'No worksheet found in Excel file')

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
  const created = []
  const errors = []
  const createdRelations = {
    products: [],
  }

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

    try {
      const payload = await mapRowToPayload(raw, lookups, createdRelations)
      const order = await createOrder(payload)
      created.push({
        row: rowNumber,
        id: order.id,
        status: order.status,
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
