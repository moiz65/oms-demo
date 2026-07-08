import { Router } from 'express'
import * as customerController from '../controllers/customer.controller.js'
import { authorizeRequest } from '../middleware/authorizeRequest.js'

const router = Router()

router.get('/', authorizeRequest, customerController.list)
router.get('/:id', authorizeRequest, customerController.getById)
router.post('/', authorizeRequest, customerController.create)
router.patch('/:id', authorizeRequest, customerController.update)
router.delete('/:id', authorizeRequest, customerController.remove)

export default router
