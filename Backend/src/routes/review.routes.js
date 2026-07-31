import { Router } from 'express'
import { authorizeRequest } from '../middleware/authorizeRequest.js'
import * as reviewController from '../controllers/review.controller.js'

const router = Router()

router.use(authorizeRequest)

router.get('/', reviewController.listReviews)
router.patch('/:id', reviewController.updateReview)
router.delete('/:id', reviewController.removeReview)

export default router
