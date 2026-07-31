import { Router } from 'express'
import { authenticate } from '../middleware/authenticate.js'
import * as settingsController from '../controllers/settings.controller.js'
import * as reviewController from '../controllers/review.controller.js'

const router = Router()

router.get('/tracking', authenticate, settingsController.getTrackingSettings)
router.patch('/tracking', authenticate, settingsController.updateTrackingSettings)

router.get('/reviews', authenticate, reviewController.getReviewSettings)
router.patch('/reviews', authenticate, reviewController.updateReviewSettings)

export default router
