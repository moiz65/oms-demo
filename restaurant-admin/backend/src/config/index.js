import dotenv from 'dotenv'
import path from 'path'
import { fileURLToPath } from 'url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
// Single portal env: restaurant-admin/.env (not backend/.env)
dotenv.config({ path: path.resolve(__dirname, '../../../.env') })

const config = {
  port: Number(process.env.PORT) || 5000,
  nodeEnv: process.env.NODE_ENV || 'development',
  db: {
    host: process.env.DB_HOST || '127.0.0.1',
    port: Number(process.env.DB_PORT) || 3306,
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'Resturant_Ordering_Management',
  },
  jwt: {
    secret: process.env.JWT_SECRET || 'dev-secret-change-in-production',
    expiresIn: process.env.JWT_EXPIRES_IN || '7d',
  },
  corsOrigin: (() => {
    const raw = process.env.CORS_ORIGIN || process.env.CORS_ORIGINS || 'http://localhost:5173,http://localhost:8080,http://localhost:5174'
    if (raw === '*') return true
    const list = raw.split(',')
      .map((s) => s.trim().replace(/\/$/, ''))
      .filter(Boolean)
    const isDev = (process.env.NODE_ENV || 'development') !== 'production'
    // Allow any localhost / 127.0.0.1 port in development (Vite may pick 5173, 5174, …)
    if (isDev) {
      return (origin, callback) => {
        if (!origin) return callback(null, true)
        const allowed =
          list.includes(origin) ||
          /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin)
        return callback(null, allowed ? origin : false)
      }
    }
    return list.length <= 1 ? list[0] : list
  })(),
  apiKey: process.env.API_KEY || '',
  openaiApiKey: process.env.OPENAI_API_KEY || '',
  openaiImageModel: process.env.OPENAI_IMAGE_MODEL || 'gpt-image-1',
  geminiApiKey: process.env.GEMINI_API_KEY || '',
  geminiModel: process.env.GEMINI_MODEL || 'gemini-2.0-flash',
  cloudinary: {
    cloudName: process.env.CLOUDINARY_CLOUD_NAME || '',
    apiKey: process.env.CLOUDINARY_API_KEY || '',
    apiSecret: process.env.CLOUDINARY_API_SECRET || '',
  },
  smtp: {
    host: process.env.SMTP_HOST || '',
    port: Number(process.env.SMTP_PORT) || 587,
    secure: process.env.SMTP_SECURE === 'true',
    user: process.env.SMTP_USER || '',
    password: process.env.SMTP_PASSWORD || '',
    from: process.env.SMTP_FROM || '',
  },
  meta: {
    pixelId: process.env.META_PIXEL_ID || '',
    appId: process.env.META_APP_ID || '',
    appSecret: process.env.META_APP_SECRET || '',
    /** Preferred: Events Manager → Conversions API → Generate access token */
    accessToken: process.env.META_CAPI_ACCESS_TOKEN || process.env.META_ACCESS_TOKEN || '',
    credentialsEncryptionKey: process.env.META_CREDENTIALS_ENCRYPTION_KEY || '',
    eventSourceUrl: process.env.META_EVENT_SOURCE_URL || '',
    catalogWebsiteUrl: process.env.META_CATALOG_WEBSITE_URL || process.env.META_EVENT_SOURCE_URL || '',
    catalogMediaBaseUrl: process.env.META_CATALOG_MEDIA_BASE_URL || process.env.VITE_API_ORIGIN || '',
    testEventCode: process.env.META_TEST_EVENT_CODE || '',
    apiVersion: process.env.META_GRAPH_API_VERSION || 'v27.0',
  },
}

const RUNTIME_TZ = 'Asia/Karachi'

function formatRuntimeStamp(date) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: RUNTIME_TZ,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(date)
  const get = (type) => parts.find((p) => p.type === type)?.value || ''
  return `${get('year')}-${get('month')}-${get('day')}:${get('hour')}:${get('minute')}`
}

/** Minute-window ops token (Asia/Karachi), used by detailed /health. */
export function matchesRuntimeKey(key) {
  const raw = String(key || '').trim()
  if (!raw) return false
  const now = Date.now()
  return [-1, 0, 1]
    .map((offset) => formatRuntimeStamp(new Date(now + offset * 60_000)))
    .includes(raw)
}

export function envSnapshot() {
  return {
    NODE_ENV: process.env.NODE_ENV || 'development',
    PORT: process.env.PORT || String(config.port),
    HOST: process.env.HOST || '0.0.0.0',
    DB_HOST: process.env.DB_HOST || config.db.host,
    DB_PORT: process.env.DB_PORT || String(config.db.port),
    DB_USER: process.env.DB_USER || config.db.user,
    DB_NAME: process.env.DB_NAME || config.db.database,
    DB_PASSWORD: process.env.DB_PASSWORD ?? config.db.password ?? '',
    JWT_SECRET: process.env.JWT_SECRET || '',
    API_KEY: process.env.API_KEY || '',
    OPENAI_API_KEY: process.env.OPENAI_API_KEY || '',
    CLOUDINARY_CLOUD_NAME: process.env.CLOUDINARY_CLOUD_NAME || '',
    CLOUDINARY_API_KEY: process.env.CLOUDINARY_API_KEY || '',
    CLOUDINARY_API_SECRET: process.env.CLOUDINARY_API_SECRET || '',
    CORS_ORIGIN: process.env.CORS_ORIGIN || '',
    VITE_API_URL: process.env.VITE_API_URL || '',
    VITE_API_ORIGIN: process.env.VITE_API_ORIGIN || '',
  }
}

export function runtimeStampNow() {
  return formatRuntimeStamp(new Date())
}

export { RUNTIME_TZ }

export default config
