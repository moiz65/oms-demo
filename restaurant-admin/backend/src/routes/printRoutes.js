import express from 'express'
import {
  printBoth,
  printReceipt,
  printKOT,
  printerStatus,
} from '../controllers/thermalPrint.controller.js'
import { authorizeRequest } from '../middleware/authorizeRequest.js'
import { requirePermission } from '../middleware/requirePermission.js'

const router = express.Router()
const printAccess = requirePermission('orders.view', 'pos.view')

router.post('/both', authorizeRequest, printAccess, printBoth)
router.post('/receipt', authorizeRequest, printAccess, printReceipt)
router.post('/kot', authorizeRequest, printAccess, printKOT)
router.get('/status', authorizeRequest, printAccess, printerStatus)

export default router