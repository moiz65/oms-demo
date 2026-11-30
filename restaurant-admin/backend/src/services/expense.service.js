import { ApiError } from '../utils/response.js'
import { newId } from '../utils/ids.js'
import { parseBranchId, parseBranchScope } from '../utils/branchQuery.js'
import * as expenseModel from '../models/expense.model.js'

const PAYMENT_METHODS = new Set(['cash', 'card', 'bank_transfer', 'other'])

function normalizeDate(value) {
  if (!value) return null
  const s = String(value).slice(0, 10)
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return null
  return s
}

function normalizeAmount(value) {
  const n = Number(value)
  if (!Number.isFinite(n) || n < 0) return null
  return Math.round(n * 100) / 100
}

function normalizePaymentMethod(value) {
  const key = String(value || 'cash').trim().toLowerCase()
  return PAYMENT_METHODS.has(key) ? key : null
}

export async function listCategories(query = {}) {
  return expenseModel.findAllCategories({ branchId: parseBranchId(query) })
}

export async function getCategory(id) {
  const category = await expenseModel.findCategoryById(id)
  if (!category) throw new ApiError(404, 'Expense category not found')
  return category
}

export async function createCategory(payload) {
  const name = payload.name?.trim()
  if (!name) throw new ApiError(400, 'Name is required')

  const branchScope = parseBranchScope(payload.branchId)
  return expenseModel.insertCategory({
    id: newId('exp_cat'),
    name,
    description: payload.description?.trim() || '',
    sortOrder: Number(payload.sortOrder) || 0,
    isActive: payload.isActive !== false,
    branchId: branchScope === undefined ? null : branchScope,
  })
}

export async function updateCategory(id, payload) {
  const existing = await getCategory(id)
  const name = payload.name?.trim() || existing.name
  const branchScope =
    payload.branchId !== undefined ? parseBranchScope(payload.branchId) : existing.branchId

  return expenseModel.updateCategoryRecord(id, {
    name,
    description:
      payload.description !== undefined
        ? String(payload.description || '').trim()
        : existing.description,
    sortOrder:
      payload.sortOrder !== undefined ? Number(payload.sortOrder) || 0 : existing.sortOrder,
    isActive: payload.isActive !== undefined ? payload.isActive !== false : existing.isActive,
    branchId: branchScope,
  })
}

export async function removeCategory(id) {
  await getCategory(id)
  await expenseModel.deleteCategoryRecord(id)
  return { id }
}

export async function listExpenses(query = {}) {
  const paymentMethod = normalizePaymentMethod(query.paymentMethod)
  return expenseModel.findAllExpenses({
    branchId: parseBranchId(query),
    categoryId: query.categoryId || null,
    from: normalizeDate(query.from) || null,
    to: normalizeDate(query.to) || null,
    paymentMethod: query.paymentMethod ? paymentMethod : null,
  })
}

export async function getExpense(id) {
  const expense = await expenseModel.findExpenseById(id)
  if (!expense) throw new ApiError(404, 'Expense not found')
  return expense
}

export async function createExpense(payload, user = null) {
  const title = payload.title?.trim()
  if (!title) throw new ApiError(400, 'Title is required')

  const amount = normalizeAmount(payload.amount)
  if (amount == null) throw new ApiError(400, 'Valid amount is required')

  const expenseDate = normalizeDate(payload.expenseDate) || new Date().toISOString().slice(0, 10)
  const paymentMethod = normalizePaymentMethod(payload.paymentMethod)
  if (!paymentMethod) throw new ApiError(400, 'Invalid payment method')

  let categoryId = payload.categoryId || null
  if (categoryId) {
    const category = await expenseModel.findCategoryById(categoryId)
    if (!category) throw new ApiError(400, 'Expense category not found')
  }

  const branchScope = parseBranchScope(payload.branchId)

  return expenseModel.insertExpense({
    id: newId('expense'),
    categoryId,
    title,
    amount,
    expenseDate,
    paymentMethod,
    notes: payload.notes?.trim() || '',
    branchId: branchScope === undefined ? null : branchScope,
    createdBy: user?.id || null,
  })
}

export async function updateExpense(id, payload) {
  const existing = await getExpense(id)

  const title = payload.title?.trim() || existing.title
  const amount =
    payload.amount !== undefined ? normalizeAmount(payload.amount) : existing.amount
  if (amount == null) throw new ApiError(400, 'Valid amount is required')

  const expenseDate =
    payload.expenseDate !== undefined
      ? normalizeDate(payload.expenseDate) || existing.expenseDate
      : existing.expenseDate

  const paymentMethod =
    payload.paymentMethod !== undefined
      ? normalizePaymentMethod(payload.paymentMethod)
      : existing.paymentMethod
  if (!paymentMethod) throw new ApiError(400, 'Invalid payment method')

  let categoryId =
    payload.categoryId !== undefined ? payload.categoryId || null : existing.categoryId
  if (categoryId) {
    const category = await expenseModel.findCategoryById(categoryId)
    if (!category) throw new ApiError(400, 'Expense category not found')
  }

  const branchScope =
    payload.branchId !== undefined ? parseBranchScope(payload.branchId) : existing.branchId

  return expenseModel.updateExpenseRecord(id, {
    categoryId,
    title,
    amount,
    expenseDate,
    paymentMethod,
    notes:
      payload.notes !== undefined ? String(payload.notes || '').trim() : existing.notes,
    branchId: branchScope,
  })
}

export async function removeExpense(id) {
  await getExpense(id)
  await expenseModel.deleteExpenseRecord(id)
  return { id }
}
