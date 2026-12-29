import pool from '../config/database.js'
import {
  DEFAULT_ABANDONED_CART_EMAIL_TEMPLATE,
  DEFAULT_ORDER_UPDATE_EMAIL_TEMPLATE,
} from '../constants/abandonedCartEmailDefaults.js'

function parseTemplate(raw) {
  if (!raw) return null
  if (typeof raw === 'object') return raw
  try {
    return JSON.parse(raw)
  } catch {
    return null
  }
}

function mergeTemplateBlocks(rawBlocks, defaults) {
  if (!Array.isArray(rawBlocks)) return defaults.blocks
  const defaultsByType = new Map(
    defaults.blocks.map((block) => [block.type, block]),
  )
  return rawBlocks.filter((block) => block && typeof block === 'object' && !Array.isArray(block)).map((block, index) => {
    const defaults = defaultsByType.get(block?.type)
    if (!defaults) return block
    return {
      ...defaults,
      ...block,
      id: block.id || `${block.type}-${index + 1}`,
    }
  })
}

function mapTemplate(row, defaults) {
  if (!row) return defaults
  const savedTemplate = parseTemplate(row.blocks)
  return {
    subject: row.subject || defaults.subject,
    blocks: mergeTemplateBlocks(savedTemplate, defaults),
    updatedAt: row.updated_at || null,
  }
}

export async function findAbandonedCartEmailTemplate() {
  const [rows] = await pool.query(
    'SELECT * FROM abandoned_cart_email_settings WHERE id = :id LIMIT 1',
    { id: 'ac_email_default' },
  )
  return mapTemplate(rows[0], DEFAULT_ABANDONED_CART_EMAIL_TEMPLATE)
}

export async function saveAbandonedCartEmailTemplate(template) {
  await pool.query(
    `INSERT INTO abandoned_cart_email_settings (id, subject, blocks)
     VALUES (:id, :subject, :blocks)
     ON DUPLICATE KEY UPDATE subject = VALUES(subject), blocks = VALUES(blocks)`,
    {
      id: 'ac_email_default',
      subject: template.subject,
      blocks: JSON.stringify(template.blocks),
    },
  )
  return findAbandonedCartEmailTemplate()
}

export async function findOrderUpdateEmailTemplate() {
  const [rows] = await pool.query(
    'SELECT * FROM order_update_email_settings WHERE id = :id LIMIT 1',
    { id: 'order_update_default' },
  )
  const template = mapTemplate(rows[0], DEFAULT_ORDER_UPDATE_EMAIL_TEMPLATE)
  if (!template.blocks.some((block) => block.type === 'trackingButton')) {
    const trackingButton = DEFAULT_ORDER_UPDATE_EMAIL_TEMPLATE.blocks.find((block) => block.type === 'trackingButton')
    const ids = new Set(template.blocks.map((block) => block.id))
    let id = trackingButton.id
    for (let suffix = 2; ids.has(id); suffix += 1) id = `trackingButton-${suffix}`
    return { ...template, blocks: [...template.blocks, { ...trackingButton, id }] }
  }
  return template
}

export async function saveOrderUpdateEmailTemplate(template) {
  await pool.query(
    `INSERT INTO order_update_email_settings (id, subject, blocks)
     VALUES (:id, :subject, :blocks)
     ON DUPLICATE KEY UPDATE subject = VALUES(subject), blocks = VALUES(blocks)`,
    {
      id: 'order_update_default',
      subject: template.subject,
      blocks: JSON.stringify(template.blocks),
    },
  )
  return findOrderUpdateEmailTemplate()
}
