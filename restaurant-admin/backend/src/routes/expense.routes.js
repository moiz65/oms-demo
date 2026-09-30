import { Router } from 'express'
import * as expenseController from '../controllers/expense.controller.js'
import { authorizeRequest } from '../middleware/authorizeRequest.js'
import { requirePermission } from '../middleware/requirePermission.js'

const router = Router()

router.get(
  '/categories',
  authorizeRequest,
  requirePermission('expenses.view'),
  expenseController.listCategories,
)
router.get(
  '/categories/:id',
  authorizeRequest,
  requirePermission('expenses.view'),
  expenseController.getCategory,
)
router.post(
  '/categories',
  authorizeRequest,
  requirePermission('expenses.manage'),
  expenseController.createCategory,
)
router.patch(
  '/categories/:id',
  authorizeRequest,
  requirePermission('expenses.manage'),
  expenseController.updateCategory,
)
router.delete(
  '/categories/:id',
  authorizeRequest,
  requirePermission('expenses.manage'),
  expenseController.removeCategory,
)

router.get('/', authorizeRequest, requirePermission('expenses.view'), expenseController.listExpenses)
router.get('/:id', authorizeRequest, requirePermission('expenses.view'), expenseController.getExpense)
router.post('/', authorizeRequest, requirePermission('expenses.manage'), expenseController.createExpense)
router.patch(
  '/:id',
  authorizeRequest,
  requirePermission('expenses.manage'),
  expenseController.updateExpense,
)
router.delete(
  '/:id',
  authorizeRequest,
  requirePermission('expenses.manage'),
  expenseController.removeExpense,
)

export default router
