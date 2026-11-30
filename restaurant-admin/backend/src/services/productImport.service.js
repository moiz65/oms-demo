import ExcelJS from 'exceljs'
import * as catalog from '../models/catalog.model.js'
import {
  createAddon,
  createBrand,
  createCategory,
  createProduct,
  createTaxCode,
  listProducts,
  updateProduct,
} from './catalog.service.js'
import { ApiError } from '../utils/response.js'

export const PRODUCT_IMPORT_COLUMNS = [
  { key: 'name', header: 'name', width: 28, required: true },
  { key: 'branch_code', header: 'branch_code', width: 12 },
  { key: 'category_name', header: 'category_name', width: 18 },
  { key: 'brand_name', header: 'brand_name', width: 16 },
  { key: 'price', header: 'price', width: 12 },
  { key: 'discounted_price', header: 'discounted_price', width: 16 },
  { key: 'stock', header: 'stock', width: 12 },
  { key: 'status', header: 'status', width: 14 },
  { key: 'description', header: 'description', width: 36 },
  { key: 'tag', header: 'tag', width: 14 },
  { key: 'is_featured', header: 'is_featured', width: 12 },
  { key: 'sort_order', header: 'sort_order', width: 12 },
  { key: 'image_url', header: 'image_url', width: 28 },
  { key: 'tax_code', header: 'tax_code', width: 14 },
  { key: 'tax_mode', header: 'tax_mode', width: 12 },
  { key: 'addon_mode', header: 'addon_mode', width: 12 },
  { key: 'addon_names', header: 'addon_names', width: 28 },
  { key: 'branch_name', header: 'branch_name', width: 18 },
  { key: 'variations', header: 'variations', width: 32 },
]

const HEADER_KEYS = PRODUCT_IMPORT_COLUMNS.map((c) => c.header)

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

function truthy(value) {
  const v = cellText(value).toLowerCase()
  return ['1', 'true', 'yes', 'y', 'featured'].includes(v)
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

function parseStock(value) {
  const raw = cellText(value)
  if (!raw) return -1
  if (/^(unlimited|inf|infinity|∞)$/i.test(raw)) return -1
  const n = Number(raw)
  if (!Number.isFinite(n)) return -1
  return n < 0 ? -1 : n
}

function parseOptionalNumber(value, fallback = null) {
  const raw = cellText(value)
  if (!raw) return fallback
  const n = Number(raw)
  return Number.isFinite(n) ? n : fallback
}

function parseVariations(value) {
  const raw = cellText(value)
  if (!raw) return []
  if (raw.startsWith('[')) {
    try {
      const parsed = JSON.parse(raw)
      if (Array.isArray(parsed)) {
        return parsed
          .map((v, i) => ({
            id: v.id || `var_${i + 1}`,
            name: String(v.name || '').trim(),
            price: Number(v.price ?? 0),
            discountedPrice:
              v.discountedPrice == null || v.discountedPrice === ''
                ? null
                : Number(v.discountedPrice),
          }))
          .filter((v) => v.name)
      }
    } catch {
      /* fall through */
    }
  }
  return raw
    .split(/[|;]/)
    .map((part, i) => {
      const bits = part.split(':').map((b) => b.trim()).filter(Boolean)
      if (!bits.length) return null
      const name = bits[0]
      const price = Number(bits[1] ?? 0)
      const discountedPrice = bits[2] != null && bits[2] !== '' ? Number(bits[2]) : null
      return {
        id: `var_${i + 1}`,
        name,
        price: Number.isFinite(price) ? price : 0,
        discountedPrice: Number.isFinite(discountedPrice) ? discountedPrice : null,
      }
    })
    .filter(Boolean)
}

function findByName(list, name) {
  const needle = String(name || '').trim().toLowerCase()
  if (!needle) return null
  return list.find((item) => String(item.name || '').trim().toLowerCase() === needle) || null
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

function styleHeaderRow(row) {
  row.font = { bold: true, color: { argb: 'FFFFFFFF' } }
  row.fill = {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb: 'FF1F2937' },
  }
  row.alignment = { vertical: 'middle', wrapText: true }
}

async function loadLookups() {
  const [categories, brands, addons, taxCodes, branches] = await Promise.all([
    catalog.findAllCategories({}),
    catalog.findAllBrands({}),
    catalog.findAllAddons({}),
    catalog.findAllTaxCodes(),
    catalog.findAllBranches(),
  ])
  return { categories, brands, addons, taxCodes, branches }
}

function productToRow(product, lookups) {
  const category = lookups.categories.find((c) => c.id === product.categoryId)
  const brand = lookups.brands.find((b) => b.id === product.brandId)
  const branch = lookups.branches.find((b) => b.id === product.branchId)
  const tax = lookups.taxCodes.find((t) => t.id === product.taxCodeId)
  const addonNames = (
    Array.isArray(product.addons) && product.addons.length
      ? product.addons.map((a) => a.name || lookups.addons.find((x) => x.id === a.id)?.name)
      : (product.addonIds || []).map((id) => lookups.addons.find((a) => a.id === id)?.name)
  )
    .filter(Boolean)
    .join('; ')
  const variations = Array.isArray(product.variations)
    ? product.variations
        .map((v) => {
          if (v.discountedPrice != null && v.discountedPrice !== '') {
            return `${v.name}:${v.price}:${v.discountedPrice}`
          }
          return `${v.name}:${v.price}`
        })
        .join('|')
    : ''

  return {
    name: product.name || '',
    branch_code: product.branchId
      ? normalizeBranchCode(branch?.code) || branch?.code || ''
      : '',
    category_name: category?.name || '',
    brand_name: brand?.name || '',
    price: product.price ?? 0,
    discounted_price: product.discountedPrice ?? '',
    stock: Number(product.stock) < 0 ? 'unlimited' : product.stock ?? 0,
    status: product.status || 'active',
    description: product.description || '',
    tag: product.tag || '',
    is_featured: product.isFeatured ? 'yes' : 'no',
    sort_order: product.sortOrder ?? 0,
    image_url: product.image || '',
    tax_code: tax?.code || tax?.name || '',
    tax_mode: product.taxCodeId ? product.taxMode || 'inclusive' : '',
    addon_mode: product.addonMode || '',
    addon_names: addonNames,
    branch_name: product.branchId ? branch?.name || '' : 'all',
    variations,
  }
}

function addExamplesSheet(workbook, branches) {
  const sheet = workbook.addWorksheet('Examples')
  sheet.addRow(HEADER_KEYS)
  styleHeaderRow(sheet.getRow(1))
  PRODUCT_IMPORT_COLUMNS.forEach((col, i) => {
    sheet.getColumn(i + 1).width = col.width
  })

  const codeA = normalizeBranchCode(branches[0]?.code) || '01'
  const codeB = normalizeBranchCode(branches[1]?.code) || '02'
  const nameA = branches[0]?.name || 'Branch A'
  const nameB = branches[1]?.name || 'Branch B'

  const samples = [
    // Minimal: name + price only, all-branches, no tax
    ['Import Tea', '', 'Beverages', '', 250, '', 'unlimited', 'active', '', '', 'no', 0, '', '', '', 'none', '', 'all', ''],
    // Branch-scoped with tax
    ['Import Steak', codeA, 'Mains', 'House', 1899, 1699, 20, 'active', 'Grilled steak', 'Popular', 'yes', 1, '', 'GST', 'inclusive', 'none', '', nameA, ''],
    // Other branch + variations
    ['Import Pizza', codeB, 'Mains', '', 1200, '', 10, 'active', '', '', 'no', 2, '', '', '', 'selected', 'Extra Cheese', nameB, 'Small:800|Large:1200'],
    // Inactive + exclusive tax
    ['Import Special', codeA, 'Mains', '', 999, '', 0, 'inactive', 'Seasonal', '', 'no', 9, '', 'GST', 'exclusive', 'all', '', nameA, ''],
  ]
  samples.forEach((row) => sheet.addRow(row))
  sheet.addRow([])
  sheet.addRow(['Notes'])
  sheet.addRow(['- Import reads the "Products" sheet only. This Examples sheet is guidance.'])
  sheet.addRow(['- branch_code (2-digit) is preferred. Blank + selected admin branch → that branch. Blank + All Branches → all.'])
  sheet.addRow(['- Blank price → 0. Blank tax_code → no tax (never invents tax). Blank addon_mode → none.'])
  sheet.addRow(['- Blank stock → unlimited.'])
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

/**
 * Write (or replace) a Products worksheet using the shared import schema.
 * Used by product templates and the unified Excel data pack (Orders dropdowns/VLOOKUP).
 */
export function writeProductsWorksheet(
  workbook,
  { products = [], lookups, sheetName = 'Products', spareRows = 500 } = {},
) {
  const existing = workbook.getWorksheet(sheetName)
  if (existing) workbook.removeWorksheet(existing.id)

  const sheet = workbook.addWorksheet(sheetName)
  sheet.addRow(HEADER_KEYS)
  styleHeaderRow(sheet.getRow(1))
  PRODUCT_IMPORT_COLUMNS.forEach((col, i) => {
    sheet.getColumn(i + 1).width = col.width
  })

  const sorted = [...(products || [])].sort((a, b) =>
    String(a.name || '').localeCompare(String(b.name || '')),
  )
  for (const product of sorted) {
    const row = productToRow(product, lookups)
    sheet.addRow(PRODUCT_IMPORT_COLUMNS.map((c) => row[c.key] ?? ''))
  }

  const priceIdx = PRODUCT_IMPORT_COLUMNS.findIndex((c) => c.key === 'price') + 1
  const discountedIdx = PRODUCT_IMPORT_COLUMNS.findIndex((c) => c.key === 'discounted_price') + 1
  const dataLast = Math.max(2, sorted.length + 1)
  const rangeLast = Math.max(dataLast, spareRows)

  // Freeze header + filter for easier editing
  sheet.views = [{ state: 'frozen', ySplit: 1, activeCell: 'A2' }]
  sheet.autoFilter = {
    from: { row: 1, column: 1 },
    to: { row: rangeLast, column: PRODUCT_IMPORT_COLUMNS.length },
  }

  return {
    sheet,
    lastRow: dataLast,
    rangeLast,
    productRange: `${sheetName}!$A$2:$A$${rangeLast}`,
    /** name … discounted_price block so Orders can prefer sale price */
    lookupRange: `${sheetName}!$A$2:${colLetter(Math.max(priceIdx, discountedIdx))}$${rangeLast}`,
    priceColumnIndex: priceIdx,
    discountedColumnIndex: discountedIdx,
  }
}

export async function buildProductTemplateWorkbook({ includeExamples = true } = {}) {
  const lookups = await loadLookups()
  const workbook = new ExcelJS.Workbook()
  workbook.creator = 'Restaurant Admin'
  workbook.created = new Date()

  writeProductsWorksheet(workbook, { products: [], lookups })
  if (includeExamples) addExamplesSheet(workbook, lookups.branches)

  return workbook.xlsx.writeBuffer()
}

export async function buildProductExportWorkbook({ branchId = null } = {}) {
  const lookups = await loadLookups()
  const products = await listProducts(branchId ? { branchId } : {})
  const workbook = new ExcelJS.Workbook()
  workbook.creator = 'Restaurant Admin'
  workbook.created = new Date()

  writeProductsWorksheet(workbook, { products, lookups })
  addExamplesSheet(workbook, lookups.branches)

  return workbook.xlsx.writeBuffer()
}

export { loadLookups as loadProductLookups, productToRow }

function slugCode(value) {
  return String(value || '')
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 24) || 'TAX'
}

async function ensureCategory(lookups, createdRelations, nameOrId) {
  const raw = cellText(nameOrId)
  if (!raw) return null
  const existing =
    lookups.categories.find((c) => c.id === raw) || findByName(lookups.categories, raw)
  if (existing) return existing.id

  const created = await createCategory({ name: raw, isVisible: true, branchId: null })
  lookups.categories.push(created)
  createdRelations.categories.push({ id: created.id, name: created.name })
  return created.id
}

async function ensureBrand(lookups, createdRelations, nameOrId) {
  const raw = cellText(nameOrId)
  if (!raw) return null
  const existing =
    lookups.brands.find((b) => b.id === raw) || findByName(lookups.brands, raw)
  if (existing) return existing.id

  const created = await createBrand({ name: raw, branchId: null })
  lookups.brands.push(created)
  createdRelations.brands.push({ id: created.id, name: created.name })
  return created.id
}

async function ensureAddon(lookups, createdRelations, name) {
  const raw = cellText(name)
  if (!raw) return null
  const existing = findByName(lookups.addons, raw)
  if (existing) return existing.id

  const created = await createAddon({ name: raw, price: 0, status: 'active', branchId: null })
  lookups.addons.push(created)
  createdRelations.addons.push({ id: created.id, name: created.name })
  return created.id
}

async function ensureTaxCode(lookups, createdRelations, nameOrCode) {
  const raw = cellText(nameOrCode)
  if (!raw) return null
  const existing =
    lookups.taxCodes.find((t) => t.id === raw) ||
    lookups.taxCodes.find((t) => String(t.code || '').toLowerCase() === raw.toLowerCase()) ||
    lookups.taxCodes.find((t) => String(t.name || '').toLowerCase() === raw.toLowerCase())
  if (existing) return existing.id

  let code = slugCode(raw)
  const used = new Set(lookups.taxCodes.map((t) => String(t.code || '').toUpperCase()))
  if (used.has(code)) {
    let i = 2
    while (used.has(`${code}_${i}`)) i += 1
    code = `${code}_${i}`.slice(0, 24)
  }

  const created = await createTaxCode({ name: raw, code, rate: 0, active: true })
  lookups.taxCodes.push(created)
  createdRelations.taxCodes.push({ id: created.id, name: created.name, code: created.code })
  return created.id
}

function resolveBranchId(lookups, row, defaultBranchId) {
  const hasExplicit =
    cellText(row.branch_code) || cellText(row.branch_name) || cellText(row.branch_id)
  if (!hasExplicit) return defaultBranchId || null

  const nameOrCode = cellText(row.branch_name) || cellText(row.branch_code)
  if (/^(all|every|any|\*)$/i.test(nameOrCode)) return null

  const branch = findBranch(lookups, {
    code: row.branch_code,
    name: row.branch_name,
    id: row.branch_id,
  })
  if (!branch) {
    throw new Error(
      `Unknown branch: ${nameOrCode || cellText(row.branch_id)}. Use a valid branch_code (e.g. 01).`,
    )
  }
  return branch.id
}

async function mapRowToPayload(row, lookups, createdRelations, defaultBranchId) {
  const name = cellText(row.name)
  if (!name) throw new Error('name is required')

  const categoryId = await ensureCategory(
    lookups,
    createdRelations,
    cellText(row.category_name) || cellText(row.category_id),
  )
  const brandId = await ensureBrand(
    lookups,
    createdRelations,
    cellText(row.brand_name) || cellText(row.brand_id),
  )

  const branchId = resolveBranchId(lookups, row, defaultBranchId)

  // Only apply tax when tax_code is present — never invent a tax.
  const taxRaw = cellText(row.tax_code) || cellText(row.tax_code_id)
  const taxCodeId = taxRaw ? await ensureTaxCode(lookups, createdRelations, taxRaw) : null
  const taxModeRaw = cellText(row.tax_mode).toLowerCase()
  const taxMode = taxCodeId
    ? ['inclusive', 'exclusive'].includes(taxModeRaw)
      ? taxModeRaw
      : 'inclusive'
    : 'inclusive'

  const addonModeRaw = cellText(row.addon_mode).toLowerCase()
  const addonMode = ['none', 'all', 'selected'].includes(addonModeRaw)
    ? addonModeRaw
    : 'none'
  let addonIds = []
  if (addonMode === 'selected' || cellText(row.addon_names)) {
    const names = cellText(row.addon_names)
      .split(/[;,|]/)
      .map((n) => n.trim())
      .filter(Boolean)
    for (const n of names) {
      const id = await ensureAddon(lookups, createdRelations, n)
      if (id) addonIds.push(id)
    }
  }

  const statusRaw = cellText(row.status).toLowerCase() || 'active'
  const status = ['active', 'inactive', 'out_of_stock'].includes(statusRaw) ? statusRaw : 'active'

  const discountedRaw = cellText(row.discounted_price)
  const price = parseOptionalNumber(row.price, 0)

  return {
    name,
    categoryId,
    brandId,
    price: price ?? 0,
    discountedPrice: discountedRaw === '' ? null : Number(discountedRaw),
    stock: parseStock(row.stock),
    status,
    description: cellText(row.description),
    tag: cellText(row.tag),
    isFeatured: truthy(row.is_featured),
    sortOrder: parseOptionalNumber(row.sort_order, 0) ?? 0,
    image: cellText(row.image_url) || cellText(row.image) || '',
    taxCodeId,
    taxMode,
    addonMode: addonIds.length && addonMode === 'none' ? 'selected' : addonMode,
    addonIds,
    branchId,
    variations: parseVariations(row.variations),
  }
}

export async function importProductsFromExcel(
  buffer,
  { updateExisting = false, defaultBranchId = null } = {},
) {
  if (!buffer?.length) throw new ApiError(400, 'Excel file is required')

  const workbook = new ExcelJS.Workbook()
  await workbook.xlsx.load(buffer)
  const sheet =
    workbook.getWorksheet('Products') ||
    workbook.worksheets.find((ws) => {
      if (String(ws.name || '').toLowerCase() === 'examples') return false
      return normalizeHeader(ws.getRow(1).getCell(1).value) === 'name'
    }) ||
    workbook.worksheets[0]

  if (!sheet || String(sheet.name || '').toLowerCase() === 'examples') {
    throw new ApiError(400, 'No Products worksheet found in Excel file')
  }

  const headerRow = sheet.getRow(1)
  const headerMap = {}
  headerRow.eachCell((cell, colNumber) => {
    const key = normalizeHeader(cell.value)
    if (key) headerMap[colNumber] = key
  })

  if (!Object.values(headerMap).includes('name')) {
    throw new ApiError(400, 'Excel must include a "name" column header in the first row')
  }

  const lookups = await loadLookups()
  if (defaultBranchId && !lookups.branches.some((b) => b.id === defaultBranchId)) {
    throw new ApiError(400, 'Selected branch was not found')
  }

  const existingProducts = updateExisting
    ? await listProducts(defaultBranchId ? { branchId: defaultBranchId } : {})
    : []
  const created = []
  const updated = []
  const errors = []
  const createdRelations = {
    categories: [],
    brands: [],
    addons: [],
    taxCodes: [],
  }

  const rowCount = sheet.actualRowCount || sheet.rowCount || 0
  for (let rowNumber = 2; rowNumber <= rowCount; rowNumber += 1) {
    const excelRow = sheet.getRow(rowNumber)
    const raw = {}
    let hasAny = false
    Object.entries(headerMap).forEach(([col, key]) => {
      const value = cellText(excelRow.getCell(Number(col)).value)
      raw[key] = value
      if (value) hasAny = true
    })
    if (!hasAny) continue
    if (/^notes?$/i.test(cellText(raw.name))) continue

    if (!cellText(raw.name)) {
      errors.push({ row: rowNumber, message: 'name is required' })
      continue
    }

    try {
      const payload = await mapRowToPayload(raw, lookups, createdRelations, defaultBranchId)
      if (updateExisting) {
        const existing = existingProducts.find(
          (p) =>
            String(p.name || '').trim().toLowerCase() === payload.name.toLowerCase() &&
            (p.branchId || null) === (payload.branchId || null),
        )
        if (existing) {
          const product = await updateProduct(existing.id, payload)
          updated.push({ row: rowNumber, id: product.id, name: product.name })
          continue
        }
      }
      const product = await createProduct(payload)
      created.push({ row: rowNumber, id: product.id, name: product.name, branchId: product.branchId })
    } catch (err) {
      errors.push({ row: rowNumber, message: err.message || 'Failed to import row' })
    }
  }

  return {
    summary: {
      created: created.length,
      updated: updated.length,
      failed: errors.length,
      total: created.length + updated.length + errors.length,
      relationsCreated:
        createdRelations.categories.length +
        createdRelations.brands.length +
        createdRelations.addons.length +
        createdRelations.taxCodes.length,
    },
    created,
    updated,
    errors,
    createdRelations,
  }
}
