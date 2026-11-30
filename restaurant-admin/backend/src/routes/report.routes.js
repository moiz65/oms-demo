import { Router } from 'express'
import { authorizeRequest } from '../middleware/authorizeRequest.js'
import { requirePermission } from '../middleware/requirePermission.js'
import * as reportController from '../controllers/report.controller.js'

const router = Router()

router.get(
  '/shift-closing',
  authorizeRequest,
  requirePermission('reports.view'),
  reportController.shiftClosing,
)

router.get(
  '/pnl',
  authorizeRequest,
  requirePermission('reports.view'),
  reportController.profitAndLoss,
)

router.get(
  '/:type',
  authorizeRequest,
  requirePermission('reports.view'),
  reportController.reportData,
)

export default router
