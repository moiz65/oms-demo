import ExcelJS from 'exceljs'
import { ApiError } from '../utils/response.js'
import * as catalog from '../models/catalog.model.js'
import {
  createExpense,
  createCategory,
  listCategories,
  listExpenses,
} from './expense.service.js'

export const EXPENSE_IMPORT_COLUMNS = [
  { key: 'title', header: 'title', width: 28, required: true },
  { key: 'amount', header: 'amount', width: 12, required: true },
  { key: 'expense_date', header: 'expense_date', width: 14 },
  { key: 'category_name', header: 'category_name', width: 18 },
  { key: 'payment_method', header: 'payment_method', width: 16 },
  { key: 'branch_code', header: 'branch_code', width: 12 },
  { key: 'branch_name', header: 'branch_name', width: 18 },
  { key: 'notes', header: 'notes', width: 32 },
]

const HEADER_KEYS = EXPENSE_IMPORT_COLUMNS.map((c) => c.header)
const VALID_PAYMENTS = new Set(['cash', 'card', 'bank_transfer', 'other'])

function cellText(value) {
  if (value == null) return ''
  if (value instanceof Date && !Number.isNaN(value.getTime())) {
    return value.toISOString().slice(0, 10)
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

function styleHeaderRow(row) {
  row.font = { bold: true, color: { argb: 'FFFFFFFF' } }
  row.fill = {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb: 'FF1F2937' },
  }
}

function findBranch(branches, { code, name }) {
  const codeKey = normalizeBranchCode(code)
  if (codeKey) {
    const byCode = branches.find(
      (b) => normalizeBranchCode(b.code) === codeKey || String(b.code || '').toUpperCase() === codeKey,
    )
    if (byCode) return byCode
  }
  const nameRaw = cellText(name)
  if (nameRaw && !/^(all|every|\*)$/i.test(nameRaw)) {
    return (
      branches.find((b) => String(b.name || '').toLowerCase() === nameRaw.toLowerCase()) || null
    )
  }
  return null
}

export async function buildExpenseTemplateWorkbook() {
  const workbook = new ExcelJS.Workbook()
  const sheet = workbook.addWorksheet('Expenses')
  sheet.addRow(HEADER_KEYS)
  styleHeaderRow(sheet.getRow(1))
  EXPENSE_IMPORT_COLUMNS.forEach((col, i) => {
    sheet.getColumn(i + 1).width = col.width
  })
  sheet.addRow([
    'Electricity bill',
    12500,
    new Date().toISOString().slice(0, 10),
    'Utilities',
    'bank_transfer',
    '01',
    '',
    'March invoice',
  ])
  sheet.views = [{ state: 'frozen', ySplit: 1 }]
  return workbook.xlsx.writeBuffer()
}

export async function buildExpenseExportWorkbook({
  branchId = null,
  categoryId = null,
  from = null,
  to = null,
  paymentMethod = null,
} = {}) {
  const [expenses, branches] = await Promise.all([
    listExpenses({ branchId, categoryId, from, to, paymentMethod }),
    catalog.findAllBranches(),
  ])
  const byId = Object.fromEntries(branches.map((b) => [b.id, b]))

  const workbook = new ExcelJS.Workbook()
  const sheet = workbook.addWorksheet('Expenses')
  sheet.addRow(HEADER_KEYS)
  styleHeaderRow(sheet.getRow(1))
  EXPENSE_IMPORT_COLUMNS.forEach((col, i) => {
    sheet.getColumn(i + 1).width = col.width
  })

  for (const row of expenses) {
    const branch = row.branchId ? byId[row.branchId] : null
    sheet.addRow([
      row.title || '',
      row.amount ?? 0,
      row.expenseDate || '',
      row.categoryName || '',
      row.paymentMethod || 'cash',
      branch ? normalizeBranchCode(branch.code) || branch.code || '' : '',
      branch?.name || (row.branchId ? '' : 'all'),
      row.notes || '',
    ])
  }
  sheet.views = [{ state: 'frozen', ySplit: 1 }]
  sheet.autoFilter = {
    from: { row: 1, column: 1 },
    to: { row: Math.max(2, expenses.length + 1), column: HEADER_KEYS.length },
  }
  return workbook.xlsx.writeBuffer()
}

export async function importExpensesFromExcel(
  buffer,
  { defaultBranchId = null } = {},
) {
  if (!buffer?.length) throw new ApiError(400, 'Excel file is required')

  const workbook = new ExcelJS.Workbook()
  await workbook.xlsx.load(buffer)
  const sheet =
    workbook.getWorksheet('Expenses') ||
    workbook.worksheets.find((ws) => {
      const h = normalizeHeader(ws.getRow(1).getCell(1).value)
      return h === 'title'
    }) ||
    workbook.worksheets[0]

  if (!sheet) throw new ApiError(400, 'No Expenses worksheet found')

  const headerMap = {}
  sheet.getRow(1).eachCell((cell, col) => {
    const key = normalizeHeader(cell.value)
    if (key) headerMap[col] = key
  })
  if (!Object.values(headerMap).includes('title')) {
    throw new ApiError(400, 'Excel must include a "title" column')
  }

  const [branches, categories] = await Promise.all([
    catalog.findAllBranches(),
    listCategories({ branchId: defaultBranchId || undefined }),
  ])
  const catList = [...categories]

  const created = []
  const errors = []
  const createdCategories = []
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
    if (!hasAny || /^notes?$/i.test(raw.title || '')) continue
    if (!raw.title) {
      errors.push({ row: rowNumber, message: 'title is required' })
      continue
    }

    try {
      const amount = Number(raw.amount)
      if (!Number.isFinite(amount) || amount < 0) {
        throw new Error('Valid amount is required')
      }

      let categoryId = null
      const catName = cellText(raw.category_name)
      if (catName) {
        let cat = catList.find(
          (c) => String(c.name || '').toLowerCase() === catName.toLowerCase(),
        )
        if (!cat) {
          cat = await createCategory({
            name: catName,
            branchId: defaultBranchId || null,
            isActive: true,
          })
          catList.push(cat)
          createdCategories.push({ id: cat.id, name: cat.name })
        }
        categoryId = cat.id
      }

      let branchId = defaultBranchId || null
      if (cellText(raw.branch_code) || cellText(raw.branch_name)) {
        if (/^(all|every|\*)$/i.test(cellText(raw.branch_name) || cellText(raw.branch_code))) {
          branchId = null
        } else {
          const branch = findBranch(branches, {
            code: raw.branch_code,
            name: raw.branch_name,
          })
          if (!branch) throw new Error(`Unknown branch: ${raw.branch_code || raw.branch_name}`)
          branchId = branch.id
        }
      }

      let paymentMethod = cellText(raw.payment_method).toLowerCase() || 'cash'
      paymentMethod = paymentMethod.replace(/\s+/g, '_')
      if (paymentMethod === 'bank' || paymentMethod === 'transfer') paymentMethod = 'bank_transfer'
      if (!VALID_PAYMENTS.has(paymentMethod)) paymentMethod = 'cash'

      const expense = await createExpense({
        title: raw.title,
        amount,
        expenseDate: cellText(raw.expense_date) || new Date().toISOString().slice(0, 10),
        categoryId,
        paymentMethod,
        notes: cellText(raw.notes),
        branchId,
      })
      created.push({ row: rowNumber, id: expense.id, title: expense.title })
    } catch (err) {
      errors.push({ row: rowNumber, message: err.message || 'Failed to import row' })
    }
  }

  return {
    summary: {
      created: created.length,
      failed: errors.length,
      total: created.length + errors.length,
      categoriesCreated: createdCategories.length,
    },
    created,
    errors,
    createdCategories,
  }
}
