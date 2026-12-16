import fs from 'fs/promises'
import path from 'path'
import nodemailer from 'nodemailer'
import config from '../config/index.js'
import { UPLOADS_DIR } from '../middleware/upload.js'
import {
  DEFAULT_ABANDONED_CART_EMAIL_TEMPLATE,
  DEFAULT_ORDER_UPDATE_EMAIL_TEMPLATE,
} from '../constants/abandonedCartEmailDefaults.js'
import {
  findAbandonedCartEmailTemplate,
  findOrderUpdateEmailTemplate,
} from '../models/abandonedCartEmail.model.js'
import { findActiveBranches } from '../models/catalog.model.js'
import { findTrackingSettings } from '../models/tracking.model.js'

const STATUS_LABELS = {
  pending: 'Pending',
  received: 'Received',
  confirmed: 'Received',
  preparing: 'Prepared',
  on_the_way: 'Rider on the way',
  delivered: 'Delivered',
  rejected: 'Rejected',
  cancelled: 'Cancelled',
}

let transporter

function escapeHtml(value) {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;')
}

function formatAmount(value) {
  return `PKR ${Number(value || 0).toFixed(2)}`
}

function normalizeCustomerName(value) {
  const name = String(value || '').trim()
  if (!name || name.includes('@')) return ''
  return name.replace(/^(?:mr|mrs|ms|miss|dr)\.?\s+/i, '').trim()
}

function firstNameOf(value) {
  return normalizeCustomerName(value).split(/\s+/)[0] || 'there'
}

function isHttpsUrl(value) {
  try {
    return new URL(value).protocol === 'https:'
  } catch {
    return false
  }
}

async function emailImageSource(value, attachments, imageCids) {
  const url = String(value || '').trim()
  if (isHttpsUrl(url)) return url

  const match = url.match(/(?:^|\/)uploads\/([\w-]+\.(?:jpe?g|png|webp|gif))$/i)
  if (!match) return ''

  const filename = match[1]
  if (imageCids.has(filename)) return `cid:${imageCids.get(filename)}`

  let content
  try {
    content = await fs.readFile(path.join(UPLOADS_DIR, filename))
  } catch (err) {
    // An image missing on this server (e.g. uploads not deployed) must not block the email
    console.warn(`[EMAIL] Skipping missing email image ${filename}: ${err.message}`)
    return ''
  }
  const cid = `uploaded-image-${attachments.length}@restaurant-admin`
  const extension = path.extname(filename).toLowerCase()
  const contentType = {
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg',
    '.png': 'image/png',
    '.webp': 'image/webp',
    '.gif': 'image/gif',
  }[extension]
  attachments.push({ filename, content, cid, contentType, contentDisposition: 'inline' })
  imageCids.set(filename, cid)
  return `cid:${cid}`
}

/**
 * Get transporter from active email configuration (database-driven)
 * Falls back to .env config if no active configuration exists
 */
function createTransportFromConfig(activeConfig) {
  const credentials = activeConfig.encrypted_credentials || {}

  if (!activeConfig.smtp_host) {
    throw new Error(`Active email configuration "${activeConfig.name}" has no SMTP host`)
  }
  if (!credentials.password) {
    throw new Error(
      credentials.decryptFailed
        ? `Saved credentials for "${activeConfig.name}" cannot be decrypted. EMAIL_ENCRYPTION_KEY differs from the key used when it was saved; edit the configuration and re-enter the password.`
        : `Active email configuration "${activeConfig.name}" has no password`,
    )
  }
  return nodemailer.createTransport({
    host: activeConfig.smtp_host,
    port: Number(activeConfig.smtp_port) || 465,
    secure: activeConfig.smtp_secure === 1 || activeConfig.smtp_secure === true,
    // Fail fast instead of hanging a request when the SMTP host is unreachable
    connectionTimeout: 10000,
    greetingTimeout: 10000,
    socketTimeout: 20000,
    // Gmail has a valid certificate; custom domains may present a hosting-provider cert
    ...(activeConfig.type === 'gmail' ? {} : { tls: { rejectUnauthorized: false } }),
    auth: {
      user: credentials.username || activeConfig.email,
      pass: credentials.password,
    },
  })
}

/**
 * Resolve the mail transport and sender for outgoing emails.
 * The active configuration from the admin dashboard always wins; .env is used
 * only when no configuration has been activated. A broken active configuration
 * is reported as an error instead of silently falling back to .env.
 */
async function resolveMailer() {
  const EmailConfigurationModel = (await import('../models/emailConfiguration.model.js')).default
  const encryptionKey = process.env.EMAIL_ENCRYPTION_KEY || 'default-key'
  const activeConfig = await EmailConfigurationModel.getActiveConfiguration(encryptionKey)

  if (activeConfig) {
    console.log(`[EMAIL] Using active email configuration: ${activeConfig.name} (${activeConfig.type})`)
    return {
      mailer: createTransportFromConfig(activeConfig),
      from: `${activeConfig.display_name || 'Restaurant'} <${activeConfig.email}>`,
      activeConfig,
    }
  }

  const { host, port, secure, user, password, from } = config.smtp
  if (!host || !from) {
    console.warn('[WARNING] No email configuration available (no active config and .env not set)')
    return null
  }

  console.log('[EMAIL] No active configuration - using fallback .env SMTP configuration')
  transporter ??= nodemailer.createTransport({
    host,
    port,
    secure,
    tls: { rejectUnauthorized: false },
    ...(user ? { auth: { user, pass: password } } : {}),
  })
  return { mailer: transporter, from, activeConfig: null }
}

export async function sendOrderStatusEmail(order) {
  const recipient = String(order.customerEmail || '').trim()
  if (!recipient || recipient.toLowerCase().endsWith('@saved.local')) {
    return { sent: false, reason: 'Customer has no deliverable email address' }
  }

  const resolved = await resolveMailer()
  if (!resolved) {
    return { sent: false, reason: 'No email configuration found. Please configure email in admin dashboard.' }
  }
  const { mailer, from: fromAddress } = resolved

  const statusLabel = STATUS_LABELS[order.status] || order.status
  const customerName = normalizeCustomerName(order.customerName)
  const firstName = firstNameOf(order.customerName)
  const restaurantName = (await findTrackingSettings()).restaurantName || 'Restaurant'
  const orderDate = order.createdAt ? new Date(order.createdAt) : new Date()
  const branches = order.branchId ? await findActiveBranches() : []
  const branch = branches.find((item) => item.id === order.branchId)
  const template = await findOrderUpdateEmailTemplate()
  const blocks = template.blocks?.length
    ? template.blocks
    : DEFAULT_ORDER_UPDATE_EMAIL_TEMPLATE.blocks
  const values = {
    firstName,
    customerName: customerName || 'there',
    orderId: order.id,
    orderStatus: String(statusLabel).toLowerCase(),
    orderTotal: formatAmount(order.total),
    orderDate: Number.isNaN(orderDate.getTime()) ? '' : orderDate.toLocaleString(),
    restaurantName,
    brandName: restaurantName,
    branchName: branch?.name || 'your selected branch',
    rejectionReason: order.rejectionReason ? ` Reason: ${order.rejectionReason}` : '',
    couponCode: order.couponCode || '',
    discountPercent: '',
    expiresAt: '',
    cartExpiresAt: '',
  }
  const interpolate = (value) => String(value || '').replace(
    /\{\{(firstName|customerName|orderId|orderStatus|orderTotal|orderDate|restaurantName|brandName|branchName|rejectionReason|couponCode|discountPercent|expiresAt|cartExpiresAt)\}\}/g,
    (_match, key) => values[key],
  )
  const items = (Array.isArray(order.items) ? order.items : []).map((item) => ({
    name: String(item.name || 'Item'),
    qty: Number(item.qty) || 1,
    price: Number(item.price) || 0,
    image: String(item.image || ''),
  }))
  const textBlocks = []
  const htmlBlocks = []
  const attachments = []
  const imageCids = new Map()

  for (const block of blocks) {
    if (block.enabled === false) continue
    if (block.type === 'brandHeader') {
      const tagline = interpolate(block.tagline)
      const logoSrc = await emailImageSource(block.logoUrl, attachments, imageCids)
      const logo = logoSrc
        ? `<img src="${escapeHtml(logoSrc)}" alt="${escapeHtml(restaurantName)}" style="display:block;max-width:180px;max-height:64px;width:auto;height:auto;margin:0 auto 8px;border:0">`
        : `<div style="width:48px;height:48px;margin:0 auto 8px;border-radius:50%;background:#ea580c;color:#fff;font-size:22px;font-weight:bold;line-height:48px;text-align:center">${escapeHtml(restaurantName.charAt(0))}</div>`
      textBlocks.push(restaurantName, tagline, '')
      htmlBlocks.push(`<div style="padding-bottom:16px;border-bottom:1px solid #e2e8f0;text-align:center">${logo}${tagline ? `<p style="margin:0;color:#64748b;font-size:11px;letter-spacing:2px;text-transform:uppercase">${escapeHtml(tagline)}</p>` : ''}</div>`)
    } else if (block.type === 'banner') {
      const imageSrc = await emailImageSource(block.imageUrl, attachments, imageCids)
      if (!imageSrc) continue
      const overlay = interpolate(block.overlayText)
      textBlocks.push(overlay, '')
      htmlBlocks.push(`<div><img src="${escapeHtml(imageSrc)}" alt="" width="600" style="display:block;width:100%;max-width:600px;height:auto;border:0;border-radius:8px">${overlay ? `<p style="margin:8px 0 0;text-align:center;font-weight:600">${escapeHtml(overlay)}</p>` : ''}</div>`)
    } else if (block.type === 'urgency') {
      const text = interpolate(block.text)
      textBlocks.push(text, '')
      htmlBlocks.push(`<div style="padding:10px 14px;border:1px solid #fed7aa;border-radius:6px;background:#fff7ed;color:#9a3412;text-align:center;font-size:14px;font-weight:600">${escapeHtml(text)}</div>`)
    } else if (block.type === 'heading') {
      const text = interpolate(block.text)
      textBlocks.push(text, '')
      htmlBlocks.push(`<h1 style="margin:0;font-size:26px;line-height:1.25;color:#1e293b">${escapeHtml(text)}</h1>`)
    } else if (block.type === 'text') {
      const text = interpolate(block.text)
      textBlocks.push(text, '')
      htmlBlocks.push(`<p style="margin:0;line-height:1.6;white-space:pre-line">${escapeHtml(text)}</p>`)
    } else if (block.type === 'items') {
      const title = interpolate(block.title || 'Your order')
      const subtotal = Number(order.subtotal ?? items.reduce((sum, item) => sum + item.qty * item.price, 0))
      const rows = items.map((item) => {
        const image = block.showImages && isHttpsUrl(item.image)
          ? `<img src="${escapeHtml(item.image)}" alt="" width="48" height="48" style="display:block;width:48px;height:48px;object-fit:cover;border-radius:5px;border:0">`
          : ''
        return `<tr><td style="padding:8px 0;vertical-align:middle">${image}</td><td style="padding:8px 10px;vertical-align:middle">${escapeHtml(item.name)}<br><span style="color:#64748b;font-size:12px">Qty ${item.qty}</span></td><td style="padding:8px 0;text-align:right;white-space:nowrap">${escapeHtml(formatAmount(item.qty * item.price))}</td></tr>`
      }).join('')
      textBlocks.push(title, ...items.map((item) => `- ${item.qty} x ${item.name} — ${formatAmount(item.qty * item.price)}`))
      if (block.showSubtotal !== false) {
        textBlocks.push(`Subtotal: ${formatAmount(subtotal)}`, `Order total: ${formatAmount(order.total)}`)
      }
      textBlocks.push('')
      htmlBlocks.push(`<div style="padding:16px;border:1px solid #e2e8f0;border-radius:8px"><h2 style="margin:0 0 8px;font-size:18px">${escapeHtml(title)}</h2><table role="presentation" width="100%" cellspacing="0" cellpadding="0">${rows || '<tr><td>Your order items</td></tr>'}</table>${block.showSubtotal !== false ? `<p style="margin:10px 0 0;border-top:1px solid #e2e8f0;padding-top:10px;text-align:right;line-height:1.7">Subtotal: ${escapeHtml(formatAmount(subtotal))}<br><strong>Order total: ${escapeHtml(formatAmount(order.total))}</strong></p>` : ''}</div>`)
    } else if (block.type === 'offers') {
      const title = interpolate(block.title)
      const couponText = interpolate(block.couponText)
      const deliveryText = interpolate(block.deliveryText)
      textBlocks.push(title, couponText, deliveryText, '')
      htmlBlocks.push(`<div style="padding:16px;border:1px solid #fed7aa;border-radius:8px;background:#fff7ed"><h2 style="margin:0 0 10px;font-size:18px">${escapeHtml(title)}</h2><p style="margin:0 0 8px;line-height:1.5">${escapeHtml(couponText)}</p><p style="margin:0;line-height:1.5">${escapeHtml(deliveryText)}</p></div>`)
    } else if (block.type === 'locations') {
      const title = interpolate(block.title || 'Your branch')
      const locationList = branch ? [branch] : await findActiveBranches()
      textBlocks.push(title, ...locationList.map((item) => [item.name, item.address, item.hours].filter(Boolean).join(' — ')), '')
      htmlBlocks.push(`<div style="padding:16px;border-radius:8px;background:#f8fafc"><h2 style="margin:0 0 10px;font-size:18px">${escapeHtml(title)}</h2><ul style="margin:0;padding-left:20px">${locationList.map((item) => `<li style="margin:0 0 8px"><strong>${escapeHtml(item.name)}</strong>${item.address ? `<br><span style="color:#64748b;font-size:12px">${escapeHtml(item.address)}</span>` : ''}${item.hours ? `<br><span style="color:#64748b;font-size:12px">${escapeHtml(item.hours)}</span>` : ''}</li>`).join('') || '<li>Contact us for branch details.</li>'}</ul></div>`)
    } else if (block.type === 'appPromo') {
      const text = interpolate(block.text)
      const appStore = isHttpsUrl(block.appStoreUrl) ? `<img src="${escapeHtml(block.appStoreUrl)}" alt="App Store" style="display:inline-block;max-height:40px;width:auto;margin:8px 4px 0;border:0">` : '<span style="display:inline-block;margin:8px 4px 0;padding:8px 12px;border-radius:4px;background:#111;color:#fff;font-size:12px">App Store</span>'
      const playStore = isHttpsUrl(block.playStoreUrl) ? `<img src="${escapeHtml(block.playStoreUrl)}" alt="Google Play" style="display:inline-block;max-height:40px;width:auto;margin:8px 4px 0;border:0">` : '<span style="display:inline-block;margin:8px 4px 0;padding:8px 12px;border-radius:4px;background:#111;color:#fff;font-size:12px">Google Play</span>'
      textBlocks.push(text, '')
      htmlBlocks.push(`<div style="padding:14px;text-align:center"><p style="margin:0">${escapeHtml(text)}</p><div>${appStore}${playStore}</div></div>`)
    } else if (block.type === 'trackingButton') {
      const base = String(block.url || '').trim()
      if (!isHttpsUrl(base) || !order.id) {
        throw new Error('Enabled tracking button requires a valid HTTPS website origin and order ID')
      }
      const website = new URL(base)
      if (website.username || website.password || website.pathname !== '/' || website.search || website.hash) {
        throw new Error('Tracking website URL must be an HTTPS origin without a path')
      }
      const url = `${website.origin}/track/${encodeURIComponent(String(order.id))}`
      const text = interpolate(block.text || 'Track your order')
      textBlocks.push(`${text}: ${url}`, '')
      htmlBlocks.push(`<div style="text-align:center"><a href="${escapeHtml(url)}" style="display:inline-block;padding:12px 24px;border-radius:6px;font-weight:600;background:#ea580c;color:#fff;text-decoration:none">${escapeHtml(text)}</a></div>`)
    } else if (block.type === 'button' || block.type === 'websiteButton') {
      const text = interpolate(block.text || 'View order')
      const url = isHttpsUrl(block.url) ? block.url : ''
      if (block.type === 'websiteButton' && !url) continue
      const style = block.type === 'button' || block.variant === 'primary'
        ? 'background:#ea580c;color:#fff;text-decoration:none'
        : block.variant === 'link'
          ? 'color:#ea580c;text-decoration:underline'
          : 'border:2px solid #ea580c;color:#ea580c;text-decoration:none'
      textBlocks.push(`${text}${url ? `: ${url}` : ''}`, '')
      htmlBlocks.push(`<div style="text-align:center"><a${url ? ` href="${escapeHtml(url)}"` : ''} style="display:inline-block;padding:12px 24px;border-radius:6px;font-weight:600;${style}">${escapeHtml(text)}</a></div>`)
    } else if (block.type === 'footer') {
      const text = interpolate(block.text)
      textBlocks.push(text)
      htmlBlocks.push(`<p style="margin:0;border-top:1px solid #e2e8f0;padding-top:16px;color:#64748b;font-size:14px;line-height:1.5">${escapeHtml(text)}</p>`)
    }
  }

  await mailer.sendMail({
    from: fromAddress,
    to: recipient,
    subject: interpolate(template.subject).replace(/[\r\n]+/g, ' '),
    text: textBlocks.join('\n').trim(),
    html: `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:600px;margin:0 auto;background:#fff;font-family:Arial,sans-serif;color:#1e293b"><tr><td style="padding:24px"><table role="presentation" width="100%" cellspacing="0" cellpadding="0">${htmlBlocks.map((block) => `<tr><td style="padding:0 0 20px">${block}</td></tr>`).join('')}</table></td></tr></table>`,
    ...(attachments.length ? { attachments } : {}),
  })

  return { sent: true }
}

/**
 * Send abandoned cart offer email to customer
 * Uses ACTIVE email configuration from database (admin dashboard)
 * 
 * Flow:
 * 1. Fetches ACTIVE email config from database
 * 2. Gets transporter which uses that config's SMTP credentials
 * 3. Renders HTML email from template with coupon/offer details
 * 4. Sends email from admin-configured email address
 * 
 * Priority Chain:
 * - PRIMARY: Active database config (set via admin dashboard)
 * - FALLBACK: .env SMTP config (if no active config)
 * - NONE: Error returned (if neither available)
 * 
 * @param {Object} cart - Cart data with customer email, items, etc
 * @param {Object} options - { couponCode, discountPercent, expiresAt }
 * @returns {Promise<{sent: boolean, reason?: string}>}
 */
export async function sendAbandonedCartOfferEmail(cart, { couponCode, discountPercent, expiresAt }) {
  const recipient = String(cart.email || '').trim()
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(recipient) || recipient.toLowerCase().endsWith('@saved.local')) {
    throw new Error('Customer does not have a deliverable email address')
  }

  const resolved = await resolveMailer()
  if (!resolved) {
    return { sent: false, reason: 'No email configuration found. Please configure email in admin dashboard.' }
  }
  const { mailer, from: fromAddress } = resolved

  const customerName = String(cart.customerName || '').trim()
  const firstName = firstNameOf(customerName)
  const emailCustomerName = normalizeCustomerName(customerName)
  const restaurantName = String(cart.details?.restaurantName || 'Bunmates')
  const items = (Array.isArray(cart.items) ? cart.items : []).map((item) => ({
    name: String(item.name || 'Item'),
    qty: Number(item.qty) || 1,
    price: Number(item.price ?? item.unitPrice ?? item.product?.price) || 0,
    image: String(item.image || item.imageUrl || item.productImage || item.product?.image || ''),
  }))
  const expiryDate = new Date(expiresAt)
  const expiryLabel = Number.isNaN(expiryDate.getTime())
    ? String(expiresAt || '')
    : expiryDate.toLocaleString()
  const template = await findAbandonedCartEmailTemplate()
  const blocks = Array.isArray(template.blocks) && template.blocks.length
    ? template.blocks
    : DEFAULT_ABANDONED_CART_EMAIL_TEMPLATE.blocks
  const values = {
    firstName,
    customerName: emailCustomerName || 'there',
    couponCode,
    discountPercent,
    expiresAt: expiryLabel,
    cartExpiresAt: expiryLabel,
    restaurantName,
    brandName: restaurantName,
  }
  const interpolate = (value) =>
    String(value || '')
      .replace(/20\s*%/g, `${discountPercent}%`)
      .replace(
        /\{\{(firstName|customerName|couponCode|discountPercent|expiresAt|cartExpiresAt|restaurantName|brandName)\}\}/g,
        (_match, key) => values[key],
      )
  const textBlocks = []
  const htmlBlocks = []
  const attachments = []
  const imageCids = new Map()
  const isHttpsUrl = (value) => {
    try {
      return new URL(value).protocol === 'https:'
    } catch {
      return false
    }
  }

  for (const block of blocks) {
    if (block.enabled === false) continue
    if (block.type === 'brandHeader') {
      const tagline = interpolate(block.tagline)
      const logoSrc = await emailImageSource(block.logoUrl, attachments, imageCids)
      const logo = logoSrc
        ? `<img src="${escapeHtml(logoSrc)}" alt="${escapeHtml(restaurantName)}" style="display:block;max-width:180px;max-height:64px;width:auto;height:auto;margin:0 auto 8px;border:0">`
        : `<div style="width:48px;height:48px;margin:0 auto 8px;border-radius:50%;background:#ea580c;color:#fff;font-size:22px;font-weight:bold;line-height:48px;text-align:center">${escapeHtml(restaurantName.charAt(0) || 'R')}</div>`
      textBlocks.push(restaurantName, tagline, '')
      htmlBlocks.push(
        `<div style="padding-bottom:16px;border-bottom:1px solid #e2e8f0;text-align:center">${logo}${tagline ? `<p style="margin:0;color:#64748b;font-size:11px;letter-spacing:2px;text-transform:uppercase">${escapeHtml(tagline)}</p>` : ''}</div>`,
      )
    } else if (block.type === 'banner') {
      const imageSrc = await emailImageSource(block.imageUrl, attachments, imageCids)
      if (imageSrc) {
        const overlayText = interpolate(block.overlayText)
        textBlocks.push(overlayText, '')
        htmlBlocks.push(
          `<div><img src="${escapeHtml(imageSrc)}" alt="" width="600" style="display:block;width:100%;max-width:600px;height:auto;border:0;border-radius:8px">${overlayText ? `<p style="margin:8px 0 0;text-align:center;font-weight:600">${escapeHtml(overlayText)}</p>` : ''}</div>`,
        )
      }
    } else if (block.type === 'urgency') {
      const text = interpolate(block.text)
      textBlocks.push(text, '')
      htmlBlocks.push(
        `<div style="padding:10px 14px;border:1px solid #fecaca;border-radius:6px;background:#fef2f2;color:#b91c1c;text-align:center;font-size:14px;font-weight:600">${escapeHtml(text)}</div>`,
      )
    } else if (block.type === 'heading') {
      const text = interpolate(block.text)
      textBlocks.push(text, '')
      htmlBlocks.push(`<h1 style="margin:0;font-size:26px;line-height:1.25;color:#1e293b">${escapeHtml(text)}</h1>`)
    } else if (block.type === 'text') {
      const text = interpolate(block.text)
      textBlocks.push(text, '')
      htmlBlocks.push(`<p style="margin:0;line-height:1.6;white-space:pre-line">${escapeHtml(text)}</p>`)
    } else if (block.type === 'items') {
      const title = interpolate(block.title || 'Your cart')
      const subtotal = items.reduce((sum, item) => sum + item.qty * item.price, 0)
      textBlocks.push(
        title,
        ...items.map((item) => `- ${item.qty} x ${item.name} — ${formatAmount(item.qty * item.price)}`),
      )
      if (block.showSubtotal !== false) textBlocks.push(`Subtotal: ${formatAmount(subtotal)}`)
      textBlocks.push('')
      const rows = items.map((item) => {
        const image = block.showImages && isHttpsUrl(item.image)
          ? `<img src="${escapeHtml(item.image)}" alt="" width="48" height="48" style="display:block;width:48px;height:48px;object-fit:cover;border-radius:5px;border:0">`
          : ''
        return `<tr><td style="padding:8px 0;vertical-align:middle">${image}</td><td style="padding:8px 10px;vertical-align:middle">${escapeHtml(item.name)}<br><span style="color:#64748b;font-size:12px">Qty ${item.qty}</span></td><td style="padding:8px 0;text-align:right;white-space:nowrap">${escapeHtml(formatAmount(item.qty * item.price))}</td></tr>`
      }).join('')
      htmlBlocks.push(
        `<div style="padding:16px;border:1px solid #e2e8f0;border-radius:8px"><h2 style="margin:0 0 8px;font-size:18px">${escapeHtml(title)}</h2><table role="presentation" width="100%" cellspacing="0" cellpadding="0">${rows || '<tr><td>Your selected items</td></tr>'}</table>${block.showSubtotal !== false ? `<p style="margin:10px 0 0;border-top:1px solid #e2e8f0;padding-top:10px;text-align:right;font-weight:600">Subtotal: ${escapeHtml(formatAmount(subtotal))}</p>` : ''}</div>`,
      )
    } else if (block.type === 'offers') {
      const title = interpolate(block.title)
      const couponText = interpolate(block.couponText)
      const deliveryText = interpolate(block.deliveryText)
      textBlocks.push(title, `- ${couponText}`, `- ${deliveryText}`, '')
      htmlBlocks.push(
        `<div style="padding:16px;border:1px solid #fed7aa;border-radius:8px;background:#fff7ed"><h2 style="margin:0 0 10px;font-size:18px">${escapeHtml(title)}</h2><p style="margin:0 0 8px;line-height:1.5">${escapeHtml(couponText)}</p><p style="margin:0;line-height:1.5">${escapeHtml(deliveryText)}</p></div>`,
      )
    } else if (block.type === 'locations') {
      const title = interpolate(block.title || 'Nearby locations')
      const branches = await findActiveBranches()
      const assignedBranches = cart.branchId
        ? branches.filter((branch) => branch.id === cart.branchId)
        : branches
      const locationLines = assignedBranches.map((branch) =>
        [branch.name, [branch.address, branch.city].filter(Boolean).join(', '), branch.hours]
          .filter(Boolean)
          .join(' — '),
      )
      textBlocks.push(title, ...locationLines, '')
      htmlBlocks.push(
        `<div style="padding:16px;border-radius:8px;background:#f8fafc"><h2 style="margin:0 0 10px;font-size:18px">${escapeHtml(title)}</h2><ul style="margin:0;padding-left:20px">${assignedBranches.map((branch) => `<li style="margin:0 0 8px"><strong>${escapeHtml(branch.name)}</strong>${branch.address || branch.city ? `<br><span style="color:#64748b;font-size:12px">${escapeHtml([branch.address, branch.city].filter(Boolean).join(', '))}</span>` : ''}${branch.hours ? `<br><span style="color:#64748b;font-size:12px">${escapeHtml(branch.hours)}</span>` : ''}</li>`).join('') || '<li>Contact us for branch details.</li>'}</ul></div>`,
      )
    } else if (block.type === 'appPromo') {
      const text = interpolate(block.text)
      const appStoreBadge = isHttpsUrl(block.appStoreUrl)
        ? `<img src="${escapeHtml(block.appStoreUrl)}" alt="App Store" style="display:inline-block;max-height:40px;width:auto;margin:8px 4px 0;border:0">`
        : ''
      const playStoreBadge = isHttpsUrl(block.playStoreUrl)
        ? `<img src="${escapeHtml(block.playStoreUrl)}" alt="Google Play" style="display:inline-block;max-height:40px;width:auto;margin:8px 4px 0;border:0">`
        : ''
      textBlocks.push(text, 'App Store · Google Play', '')
      htmlBlocks.push(
        `<div style="padding:14px;text-align:center"><p style="margin:0">${escapeHtml(text)}</p><div>${appStoreBadge || '<span style="display:inline-block;margin:8px 4px 0;padding:8px 12px;border-radius:4px;background:#111;color:#fff;font-size:12px">App Store</span>'}${playStoreBadge || '<span style="display:inline-block;margin:8px 4px 0;padding:8px 12px;border-radius:4px;background:#111;color:#fff;font-size:12px">Google Play</span>'}</div></div>`,
      )
    } else if (block.type === 'button') {
      const text = interpolate(block.text || 'Order now')
      const href = isHttpsUrl(block.url)
        ? ` href="${escapeHtml(block.url)}"`
        : ''
      textBlocks.push(`${text}${href ? `: ${block.url}` : ''}`, '')
      htmlBlocks.push(
        `<div style="text-align:center"><a${href} style="display:inline-block;padding:12px 24px;border-radius:6px;background:#ea580c;color:#fff;text-decoration:none;font-weight:600">${escapeHtml(text)}</a></div>`,
      )
    } else if (block.type === 'websiteButton') {
      const text = interpolate(block.text || 'Visit our website')
      const url = isHttpsUrl(block.url)
        ? block.url
        : ''
      if (!url) continue

      const style = block.variant === 'link'
        ? 'color:#ea580c;text-decoration:underline'
        : block.variant === 'primary'
          ? 'background:#ea580c;color:#fff;text-decoration:none'
          : 'border:2px solid #ea580c;color:#ea580c;text-decoration:none'
      textBlocks.push(`${text}: ${url}`, '')
      htmlBlocks.push(
        `<div style="text-align:center"><a href="${escapeHtml(url)}" style="display:inline-block;padding:12px 24px;border-radius:6px;font-weight:600;${style}">${escapeHtml(text)}</a></div>`,
      )
    } else if (block.type === 'footer') {
      const text = interpolate(block.text)
      textBlocks.push(text)
      htmlBlocks.push(`<p style="margin:0;border-top:1px solid #e2e8f0;padding-top:16px;color:#64748b;font-size:14px;line-height:1.5">${escapeHtml(text)}</p>`)
    }
  }

  await mailer.sendMail({
    from: fromAddress,
    to: recipient,
    subject: interpolate(template.subject || DEFAULT_ABANDONED_CART_EMAIL_TEMPLATE.subject).replace(/[\r\n]+/g, ' '),
    text: textBlocks.join('\n').trim(),
    html: `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:600px;margin:0 auto;background:#fff;font-family:Arial,sans-serif;color:#1e293b"><tr><td style="padding:24px"><table role="presentation" width="100%" cellspacing="0" cellpadding="0">${htmlBlocks.map((block) => `<tr><td style="padding:0 0 20px">${block}</td></tr>`).join('')}</table></td></tr></table>`,
    ...(attachments.length ? { attachments } : {}),
  })

  return { sent: true }
}
