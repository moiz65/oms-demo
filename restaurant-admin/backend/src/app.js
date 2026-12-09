import express from 'express'
import cors from 'cors'
import { subscribe, announceChanges } from './utils/liveEvents.js'
import path from 'path'
import fs from 'fs'
import { fileURLToPath } from 'url'
import config from './config/index.js'
import routes from './routes/index.js'
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js'
import { UPLOADS_DIR } from './middleware/upload.js'
import { initializeEmailService } from './services/emailDynamic.service.js'
import printRoutes from './routes/printRoutes.js'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const app = express()

const corsOptions = {
  origin: config.corsOrigin,
  credentials: true,
  methods: ['GET', 'HEAD', 'PUT', 'PATCH', 'POST', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-API-Key'],
  optionsSuccessStatus: 204,
}

app.use(cors(corsOptions))
// Express 5: named wildcard required for OPTIONS preflight
app.options('/{*splat}', cors(corsOptions))
app.use(express.json())
app.use(express.urlencoded({ extended: true }))

app.use('/uploads', express.static(UPLOADS_DIR))
app.use('/api/print', printRoutes)
app.get('/api/events', subscribe)
app.use('/api', announceChanges)
app.use('/api', routes)

// Initialize Dynamic Email Service
const encryptionKey = process.env.EMAIL_ENCRYPTION_KEY
if (encryptionKey) {
  initializeEmailService(encryptionKey)
  console.log('[SUCCESS] Dynamic Email Service initialized')
} else {
  console.warn('[WARNING] EMAIL_ENCRYPTION_KEY not set - email configuration will not work')
}

// Serve built admin SPA so browser refresh works on EVERY client route
// (/reports/combined, /orders/sales, /pos, /settings/*, /login, …).
const adminDistCandidates = [
  process.env.ADMIN_DIST,
  path.resolve(__dirname, '../public'),
  path.resolve(__dirname, '../../frontend/dist'),
].filter(Boolean)

const adminDist = adminDistCandidates.find((dir) =>
  fs.existsSync(path.join(dir, 'index.html')),
)

function isApiOrUpload(reqPath) {
  return (
    reqPath === '/api' ||
    reqPath.startsWith('/api/') ||
    reqPath === '/uploads' ||
    reqPath.startsWith('/uploads/')
  )
}

function sendSpaIndex(req, res, next) {
  if (isApiOrUpload(req.path)) return next()
  res.sendFile(path.join(adminDist, 'index.html'), (err) => {
    if (err) next(err)
  })
}

if (adminDist) {
  console.log(`Serving admin SPA from ${adminDist}`)
  app.use(express.static(adminDist, { index: false, fallthrough: true }))
  // Cover `/` and every nested path — GET + HEAD (refresh / prefetch)
  app.get('/', sendSpaIndex)
  app.head('/', sendSpaIndex)
  app.get('/{*splat}', sendSpaIndex)
  app.head('/{*splat}', sendSpaIndex)
}

app.use(notFoundHandler)
app.use(errorHandler)

export default app
