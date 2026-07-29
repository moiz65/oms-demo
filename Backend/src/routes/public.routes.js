import { Router } from 'express'
import * as publicController from '../controllers/public.controller.js'

const router = Router()

router.get('/tracking-settings', publicController.getTrackingSettings)
router.get('/orders/:id', publicController.getPublicOrder)
router.get('/menu', publicController.getPublicMenu)
router.get('/deals', publicController.getPublicDeals)

export default router
