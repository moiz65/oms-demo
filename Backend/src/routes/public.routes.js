import { Router } from 'express'
import * as publicController from '../controllers/public.controller.js'
import * as reviewController from '../controllers/review.controller.js'

const router = Router()

router.get('/tracking-settings', publicController.getTrackingSettings)
router.get('/orders/:id', publicController.getPublicOrder)
router.get('/orders/:id/review', reviewController.getPublicReviewEligibility)
router.post('/orders/:id/review', reviewController.submitPublicReview)
router.get('/menu', publicController.getPublicMenu)
router.get('/deals', publicController.getPublicDeals)

export default router
