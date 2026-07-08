import { Router } from 'express'
import authRoutes from './auth.routes.js'
import orderRoutes from './order.routes.js'
import customerRoutes from './customer.routes.js'

const router = Router()

router.get('/health', (_req, res) => {
  res.json({ success: true, message: 'API is running' })
})

router.use('/auth', authRoutes)
router.use('/orders', orderRoutes)
router.use('/customers', customerRoutes)

export default router
