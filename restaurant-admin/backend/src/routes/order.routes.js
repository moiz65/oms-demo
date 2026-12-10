import { Router } from 'express'
import * as orderController from '../controllers/order.controller.js'
import { authorizeRequest } from '../middleware/authorizeRequest.js'
import { requirePermission } from '../middleware/requirePermission.js'
import { uploadExcel } from '../middleware/upload.js'

const router = Router()

router.get('/', authorizeRequest, requirePermission('orders.view', 'pos.view'), orderController.list)
router.get('/sales', authorizeRequest, requirePermission('orders.view'), orderController.listSales)
router.get(
  '/import-template',
  authorizeRequest,
  requirePermission('orders.manage'),
  orderController.downloadImportTemplate,
)
router.get(
  '/export',
  authorizeRequest,
  requirePermission('orders.view', 'orders.manage'),
  orderController.exportExcel,
)
router.post(
  '/import',
  authorizeRequest,
  requirePermission('orders.manage'),
  (req, res, next) => {
    uploadExcel(req, res, (err) => {
      if (err) return next(err)
      return orderController.importExcel(req, res, next)
    })
  },
)
router.get('/riders', authorizeRequest, requirePermission('orders.view'), orderController.listRiders)
router.get('/rides', authorizeRequest, requirePermission('rides.view', 'orders.manage'), orderController.listRides)
router.post('/token-reservations', authorizeRequest, requirePermission('pos.manage'), orderController.reserveToken)
router.patch('/rides/:id/status', authorizeRequest, requirePermission('rides.manage'), orderController.updateRideStatus)
router.patch('/:id/rider', authorizeRequest, requirePermission('orders.manage'), orderController.assignRider)
router.get('/:id', authorizeRequest, requirePermission('orders.view'), orderController.getById)
router.post('/', authorizeRequest, requirePermission('orders.manage', 'pos.manage'), orderController.create)
router.patch('/:id/status', authorizeRequest, requirePermission('orders.manage', 'pos.manage'), orderController.updateStatus)
router.post(
  '/:id/transfer',
  authorizeRequest,
  requirePermission('orders.manage'),
  orderController.transfer,
)
router.delete(
  '/:id',
  authorizeRequest,
  requirePermission('orders.manage', 'sales.delete'),
  orderController.remove,
)

export default router
