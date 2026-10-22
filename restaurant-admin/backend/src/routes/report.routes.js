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

export default router
