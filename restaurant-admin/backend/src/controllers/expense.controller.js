import * as expenseService from '../services/expense.service.js'
import { sendSuccess } from '../utils/response.js'

export async function listCategories(req, res, next) {
  try {
    const categories = await expenseService.listCategories(req.query)
    sendSuccess(res, { categories })
  } catch (err) {
    next(err)
  }
}

export async function getCategory(req, res, next) {
  try {
    const category = await expenseService.getCategory(req.params.id)
    sendSuccess(res, { category })
  } catch (err) {
    next(err)
  }
}

export async function createCategory(req, res, next) {
  try {
    const category = await expenseService.createCategory(req.body)
    sendSuccess(res, { category }, 201)
  } catch (err) {
    next(err)
  }
}

export async function updateCategory(req, res, next) {
  try {
    const category = await expenseService.updateCategory(req.params.id, req.body)
    sendSuccess(res, { category })
  } catch (err) {
    next(err)
  }
}

export async function removeCategory(req, res, next) {
  try {
    const result = await expenseService.removeCategory(req.params.id)
    sendSuccess(res, result)
  } catch (err) {
    next(err)
  }
}

export async function listExpenses(req, res, next) {
  try {
    const expenses = await expenseService.listExpenses(req.query)
    sendSuccess(res, { expenses })
  } catch (err) {
    next(err)
  }
}

export async function getExpense(req, res, next) {
  try {
    const expense = await expenseService.getExpense(req.params.id)
    sendSuccess(res, { expense })
  } catch (err) {
    next(err)
  }
}

export async function createExpense(req, res, next) {
  try {
    const expense = await expenseService.createExpense(req.body, req.user)
    sendSuccess(res, { expense }, 201)
  } catch (err) {
    next(err)
  }
}

export async function updateExpense(req, res, next) {
  try {
    const expense = await expenseService.updateExpense(req.params.id, req.body)
    sendSuccess(res, { expense })
  } catch (err) {
    next(err)
  }
}

export async function removeExpense(req, res, next) {
  try {
    const result = await expenseService.removeExpense(req.params.id)
    sendSuccess(res, result)
  } catch (err) {
    next(err)
  }
}

export async function downloadExpenseImportTemplate(_req, res, next) {
  try {
    const { buildExpenseTemplateWorkbook } = await import('../services/expenseImport.service.js')
    const buffer = await buildExpenseTemplateWorkbook()
    res.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    )
    res.setHeader(
      'Content-Disposition',
      'attachment; filename="expense-import-template.xlsx"',
    )
    res.send(Buffer.from(buffer))
  } catch (err) {
    next(err)
  }
}

export async function exportExpensesExcel(req, res, next) {
  try {
    const { buildExpenseExportWorkbook } = await import('../services/expenseImport.service.js')
    const branchId =
      req.query?.branchId && req.query.branchId !== 'all' ? String(req.query.branchId) : null
    const buffer = await buildExpenseExportWorkbook({
      branchId,
      categoryId: req.query?.categoryId || null,
      from: req.query?.from || null,
      to: req.query?.to || null,
      paymentMethod: req.query?.paymentMethod || null,
    })
    res.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    )
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="expenses-export-${new Date().toISOString().slice(0, 10)}.xlsx"`,
    )
    res.send(Buffer.from(buffer))
  } catch (err) {
    next(err)
  }
}

export async function importExpensesExcel(req, res, next) {
  try {
    if (!req.file?.buffer) {
      const err = new Error('Excel file is required')
      err.statusCode = 400
      throw err
    }
    const defaultBranchIdRaw = req.body?.branchId || req.query?.branchId || ''
    const defaultBranchId =
      defaultBranchIdRaw && defaultBranchIdRaw !== 'all' ? String(defaultBranchIdRaw) : null
    const { importExpensesFromExcel } = await import('../services/expenseImport.service.js')
    const result = await importExpensesFromExcel(req.file.buffer, { defaultBranchId })
    sendSuccess(res, result)
  } catch (err) {
    next(err)
  }
}
