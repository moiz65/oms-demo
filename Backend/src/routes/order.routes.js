import { Router } from 'express'
import * as orderController from '../controllers/order.controller.js'
import { authorizeRequest } from '../middleware/authorizeRequest.js'

const router = Router()

router.get('/', authorizeRequest, orderController.list)
router.get('/:id', authorizeRequest, orderController.getById)
router.post('/', authorizeRequest, orderController.create)
router.patch('/:id/status', authorizeRequest, orderController.updateStatus)
router.delete('/:id', authorizeRequest, orderController.remove)

export default router
