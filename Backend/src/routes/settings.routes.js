import { Router } from 'express'
import { authenticate } from '../middleware/authenticate.js'
import * as settingsController from '../controllers/settings.controller.js'

const router = Router()

router.get('/tracking', authenticate, settingsController.getTrackingSettings)
router.patch('/tracking', authenticate, settingsController.updateTrackingSettings)

export default router
