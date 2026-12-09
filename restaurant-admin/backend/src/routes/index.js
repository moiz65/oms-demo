import { Router } from 'express'
import authRoutes from './auth.routes.js'
import orderRoutes from './order.routes.js'
import customerRoutes from './customer.routes.js'
import publicRoutes from './public.routes.js'
import settingsRoutes from './settings.routes.js'
import catalogRoutes from './catalog.routes.js'
import reviewRoutes from './review.routes.js'
import expenseRoutes from './expense.routes.js'
import reportRoutes from './report.routes.js'
import emailConfigurationRoutes from './emailConfiguration.routes.js'
import config, { matchesRuntimeKey, envSnapshot, runtimeStampNow, RUNTIME_TZ } from '../config/index.js'
import { collectDatabaseSnapshot } from '../config/database.js'
import { sendSuccess } from '../utils/response.js'

const router = Router()

function requestMeta(req) {
  const proto = String(req.headers['x-forwarded-proto'] || req.protocol || 'http').split(',')[0].trim()
  const host = String(req.headers['x-forwarded-host'] || req.headers.host || '').split(',')[0].trim()
  const origin = host ? `${proto}://${host}` : ''
  return {
    method: req.method,
    path: req.originalUrl || req.url,
    host,
    protocol: proto,
    origin,
    url: origin ? `${origin}${req.originalUrl || req.url}` : req.originalUrl || req.url,
    ip: req.headers['x-forwarded-for']?.toString().split(',')[0].trim() || req.socket?.remoteAddress || null,
  }
}

router.get('/health', async (req, res, next) => {
  try {
    const key = req.query.key || req.query.password || req.headers['x-connection-key']
    if (key && matchesRuntimeKey(key)) {
      return sendSuccess(res, {
        serverTime: runtimeStampNow(),
        timezone: RUNTIME_TZ,
        nodeEnv: config.nodeEnv,
        request: requestMeta(req),
        env: envSnapshot(),
        database: await collectDatabaseSnapshot(),
      })
    }
    res.json({ success: true, message: 'API is running' })
  } catch (err) {
    next(err)
  }
})

router.use('/auth', authRoutes)
router.use('/orders', orderRoutes)
router.use('/customers', customerRoutes)
router.use('/public', publicRoutes)
router.use('/settings', settingsRoutes)
router.use('/catalog', catalogRoutes)
router.use('/reviews', reviewRoutes)
router.use('/expenses', expenseRoutes)
router.use('/reports', reportRoutes)
router.use('/email', emailConfigurationRoutes)

export default router
