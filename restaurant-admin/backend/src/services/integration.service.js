import crypto from 'crypto'
import config from '../config/index.js'
import {
  findMetaPixelIntegration,
  removeMetaPixelIntegration,
  saveMetaPixelIntegration,
  setMetaPixelEnabled,
} from '../models/integration.model.js'
import { ApiError } from '../utils/response.js'

const META_PIXEL_PROVIDER = 'meta_pixel'
const PIXEL_ID_PATTERN = /^\d{5,20}$/

function encryptionKey() {
  const secret = config.meta.credentialsEncryptionKey
  if (!secret || secret.length < 32) {
    throw new ApiError(
      503,
      'Configure META_CREDENTIALS_ENCRYPTION_KEY with at least 32 characters before connecting Meta',
    )
  }
  return crypto.createHash('sha256').update(secret).digest()
}

function encryptToken(token) {
  const iv = crypto.randomBytes(12)
  const cipher = crypto.createCipheriv('aes-256-gcm', encryptionKey(), iv)
  const ciphertext = Buffer.concat([
    cipher.update(token, 'utf8'),
    cipher.final(),
  ])
  return [
    iv.toString('base64url'),
    cipher.getAuthTag().toString('base64url'),
    ciphertext.toString('base64url'),
  ].join('.')
}

function decryptToken(encrypted) {
  const [ivPart, tagPart, ciphertextPart] = String(encrypted || '').split('.')
  if (!ivPart || !tagPart || !ciphertextPart) {
    throw new ApiError(500, 'Stored Meta access token is invalid; reconnect the integration')
  }

  try {
    const decipher = crypto.createDecipheriv(
      'aes-256-gcm',
      encryptionKey(),
      Buffer.from(ivPart, 'base64url'),
    )
    decipher.setAuthTag(Buffer.from(tagPart, 'base64url'))
    return Buffer.concat([
      decipher.update(Buffer.from(ciphertextPart, 'base64url')),
      decipher.final(),
    ]).toString('utf8')
  } catch (error) {
    if (error instanceof ApiError) throw error
    throw new ApiError(
      500,
      'Unable to decrypt the stored Meta token; verify META_CREDENTIALS_ENCRYPTION_KEY',
    )
  }
}

function publicStatus(row) {
  const connected = Boolean(
    row?.pixel_id && row?.access_token_encrypted && row?.verified_at,
  )
  return {
    provider: META_PIXEL_PROVIDER,
    name: 'Meta Pixel',
    connected,
    enabled: Boolean(row?.enabled && connected),
    pixelId: row?.pixel_id || '',
    pixelName: row?.pixel_name || '',
    tokenConfigured: Boolean(row?.access_token_encrypted),
    verifiedAt: row?.verified_at || null,
  }
}

async function verifyMetaPixel(pixelId, accessToken, testEventCode) {
  const url = new URL(
    `https://graph.facebook.com/${config.meta.apiVersion}/${encodeURIComponent(pixelId)}/events`,
  )
  url.searchParams.set('access_token', accessToken)
  const payload = {
    data: [
      {
        event_name: 'MetaPixelConnectionTest',
        event_time: Math.floor(Date.now() / 1000),
        event_id: crypto.randomUUID(),
        action_source: 'system_generated',
        user_data: {
          em: [
            crypto.createHash('sha256')
              .update(`meta-pixel-test+${crypto.randomUUID()}@example.invalid`)
              .digest('hex'),
          ],
          client_user_agent: 'Meta Pixel integration verification',
        },
      },
    ],
    test_event_code: testEventCode,
  }

  let response
  try {
    response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(10_000),
    })
  } catch {
    throw new ApiError(502, 'Could not reach Meta to verify the Pixel credentials')
  }

  const body = await response.json().catch(() => null)
  if (!response.ok || !(Number(body?.events_received) > 0)) {
    const metaError = body?.error
    const code = Number.isInteger(metaError?.code)
      ? ` (#${metaError.code}${Number.isInteger(metaError.error_subcode) ? `/${metaError.error_subcode}` : ''})`
      : ''
    const message = metaError?.message
    const details = metaError?.error_user_msg || metaError?.error_user_title
    throw new ApiError(
      400,
      message
        ? `Meta could not verify this Pixel ID and access token${code}: ${message}${details && details !== message ? ` — ${details}` : ''}`
        : 'Meta did not accept the test event. Check the Pixel ID, access token, and Test Event Code.',
    )
  }

  return { id: pixelId }
}

export async function getMetaPixelIntegration() {
  return publicStatus(await findMetaPixelIntegration())
}

export async function listEnabledIntegrations() {
  const row = await findMetaPixelIntegration()
  const status = publicStatus(row)
  const integrations = status.enabled ? [status] : []

  const EmailConfigurationModel = (await import('../models/emailConfiguration.model.js')).default
  const activeEmail = await EmailConfigurationModel.getActiveConfiguration(
    process.env.EMAIL_ENCRYPTION_KEY || 'default-key',
  )
  if (activeEmail) {
    integrations.push({
      provider: 'email',
      name: activeEmail.type === 'gmail' ? 'Email (Gmail)' : 'Email (SMTP)',
      connected: true,
      enabled: true,
      configName: activeEmail.name,
      senderEmail: activeEmail.email,
      emailType: activeEmail.type,
    })
  }

  return integrations
}

export async function connectMetaPixel(payload = {}) {
  const pixelId = String(payload.pixelId || '').trim()
  const suppliedToken = String(payload.accessToken || '').trim()
  const testEventCode = String(payload.testEventCode || '').trim()
  if (!PIXEL_ID_PATTERN.test(pixelId)) {
    throw new ApiError(400, 'Enter a valid numeric Meta Pixel ID')
  }
  if (!testEventCode || testEventCode.length > 100 || /[\u0000-\u001f\u007f]/.test(testEventCode)) {
    throw new ApiError(400, 'Enter a valid Test Event Code from Meta Events Manager')
  }

  const existing = await findMetaPixelIntegration()
  const accessToken = suppliedToken || (
    existing?.pixel_id === pixelId && existing.access_token_encrypted
      ? decryptToken(existing.access_token_encrypted)
      : ''
  )
  if (!accessToken) {
    throw new ApiError(400, 'Meta Conversions API access token is required')
  }

  const accessTokenEncrypted = suppliedToken
    ? encryptToken(accessToken)
    : existing.access_token_encrypted
  const verified = await verifyMetaPixel(pixelId, accessToken, testEventCode)
  const row = await saveMetaPixelIntegration({
    pixelId: verified.id,
    pixelName: existing?.pixel_id === pixelId ? existing.pixel_name : 'Meta Pixel',
    accessTokenEncrypted,
  })
  return publicStatus(row)
}

export async function updateMetaPixelEnabled(enabled) {
  if (typeof enabled !== 'boolean') {
    throw new ApiError(400, 'Enabled must be true or false')
  }
  const existing = await findMetaPixelIntegration()
  if (enabled && !publicStatus(existing).connected) {
    throw new ApiError(400, 'Connect and verify Meta Pixel before enabling it')
  }
  return publicStatus(await setMetaPixelEnabled(enabled))
}

export async function disconnectMetaPixel() {
  await removeMetaPixelIntegration()
  return publicStatus(null)
}

export async function getPublicMetaPixelConfig() {
  const row = await findMetaPixelIntegration()
  const connected = Boolean(
    row?.pixel_id && row?.access_token_encrypted && row?.verified_at,
  )
  return {
    configured: Boolean(row),
    enabled: Boolean(row?.enabled && connected),
    pixelId: row?.enabled && connected ? row.pixel_id : null,
  }
}

export async function getEnabledMetaCredentials() {
  const row = await findMetaPixelIntegration()
  if (row) {
    if (!row.enabled || !row.pixel_id || !row.access_token_encrypted || !row.verified_at) {
      return { disabled: true }
    }
    return {
      pixelId: row.pixel_id,
      accessToken: decryptToken(row.access_token_encrypted),
    }
  }

  const accessToken = config.meta.accessToken ||
    (config.meta.appId && config.meta.appSecret
      ? `${config.meta.appId}|${config.meta.appSecret}`
      : '')
  if (!config.meta.pixelId || !accessToken) return null
  return { pixelId: config.meta.pixelId, accessToken }
}
