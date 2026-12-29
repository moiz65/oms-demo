import { strict as assert } from 'node:assert'
import { test } from 'node:test'
import nodemailer from 'nodemailer'
import pool from '../config/database.js'
import EmailConfigurationModel from '../models/emailConfiguration.model.js'
import { getOrderUpdateEmailTemplate, updateOrderUpdateEmailTemplate } from './abandonedCartEmail.service.js'
import { sendOrderStatusEmail } from './orderNotification.service.js'

test('existing templates gain a disabled tracking button and validate its website origin', async (t) => {
  let saved = {
    subject: 'Order update',
    blocks: [{ id: 'text-1', type: 'text', enabled: true, text: 'Hello' }],
  }
  t.mock.method(pool, 'query', async (sql, params) => {
    if (sql.includes('INSERT INTO order_update_email_settings')) {
      saved = { subject: params.subject, blocks: JSON.parse(params.blocks) }
      return [{}]
    }
    if (sql.includes('FROM order_update_email_settings')) return [[saved]]
    throw new Error(`Unexpected query: ${sql}`)
  })

  const template = await getOrderUpdateEmailTemplate()
  const tracking = template.blocks.find((block) => block.type === 'trackingButton')
  assert.equal(tracking.enabled, false)
  tracking.enabled = true
  await assert.rejects(updateOrderUpdateEmailTemplate(template), /Tracking website URL is required/)
  tracking.url = 'https://restaurant.example/menu'
  await assert.rejects(updateOrderUpdateEmailTemplate(template), /without a path/)
  tracking.url = 'https://restaurant.example/'
  const updated = await updateOrderUpdateEmailTemplate(template)
  assert.equal(updated.blocks.find((block) => block.type === 'trackingButton').url, 'https://restaurant.example')
  assert.equal(updated.blocks.find((block) => block.type === 'trackingButton').enabled, true)
  await assert.rejects(updateOrderUpdateEmailTemplate({
    ...updated,
    blocks: [...updated.blocks, { ...tracking, id: 'trackingButton-2' }],
  }), /Only one tracking button/)
})

test('status emails include the current order link only when tracking is enabled', async (t) => {
  let enabled = true
  const sent = []
  t.mock.method(EmailConfigurationModel, 'getActiveConfiguration', async () => ({
    name: 'Test', type: 'smtp', smtp_host: 'smtp.example', email: 'test@example.com',
    encrypted_credentials: { password: 'test' },
  }))
  t.mock.method(nodemailer, 'createTransport', () => ({
    sendMail: async (message) => { sent.push(message) },
  }))
  t.mock.method(pool, 'query', async (sql) => {
    if (sql.includes('FROM tracking_settings')) return [[]]
    if (sql.includes('FROM order_update_email_settings')) return [[{
      subject: 'Order update',
      blocks: [{ id: 'trackingButton-1', type: 'trackingButton', enabled, text: 'Track your order', url: 'https://restaurant.example' }],
    }]]
    throw new Error(`Unexpected query: ${sql}`)
  })

  const order = { id: 'ABC123', status: 'pending', customerEmail: 'customer@example.com' }
  await sendOrderStatusEmail(order)
  await sendOrderStatusEmail({ ...order, id: 'XYZ456', status: 'delivered' })
  enabled = false
  await sendOrderStatusEmail(order)

  assert.match(sent[0].html, /href="https:\/\/restaurant\.example\/track\/ABC123"/)
  assert.match(sent[0].text, /https:\/\/restaurant\.example\/track\/ABC123/)
  assert.match(sent[1].html, /href="https:\/\/restaurant\.example\/track\/XYZ456"/)
  assert.doesNotMatch(sent[2].html, /Track your order|\/track\//)
  assert.doesNotMatch(sent[2].text, /Track your order|\/track\//)
})
