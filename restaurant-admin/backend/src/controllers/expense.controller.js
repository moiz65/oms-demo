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
