/**
 * EXAMPLE: How to integrate Dynamic Email Service into orderNotification.service.js
 * 
 * This shows the minimal changes needed to migrate from static SMTP to dynamic configuration
 */

// BEFORE (Current Implementation):
// ================================
// function getTransporter() {
//   const { host, port, secure, user, password } = config.smtp
//   if (!host || !config.smtp.from) return null
//   transporter ??= nodemailer.createTransport({ host, port, secure, auth: { user, pass: password } })
//   return transporter
// }

// AFTER (New Implementation):
// ============================

import EmailUtil from '../utils/emailUtil.js'

// Replace getTransporter() with this:
export async function getEmailConfiguration() {
  return await EmailUtil.getActiveConfiguration()
}

// Update sendOrderStatusEmail:
export async function sendOrderStatusEmail(order) {
  const recipient = String(order.customerEmail || '').trim()
  if (!recipient || recipient.toLowerCase().endsWith('@saved.local')) {
    return { sent: false, reason: 'Customer has no deliverable email address' }
  }

  try {
    // Check if email is configured
    const isConfigured = await EmailUtil.isConfigured()
    if (!isConfigured) {
      console.warn('Email not configured - order notification skipped')
      return { sent: false, reason: 'Email not configured' }
    }

    // Generate email HTML (same as before)
    const html = generateOrderStatusHTML(order)

    // Send using dynamic service
    const result = await EmailUtil.send({
      to: recipient,
      subject: generateOrderSubject(order),
      html,
      emailType: 'order_status'
    })

    if (result.success) {
      return { sent: true, messageId: result.messageId }
    } else {
      console.error('Failed to send order notification:', result.error)
      return { sent: false, reason: result.error }
    }
  } catch (error) {
    console.error('Error sending order notification:', error)
    return { sent: false, reason: error.message }
  }
}

// Update sendAbandonedCartEmail:
export async function sendAbandonedCartEmail(cartData) {
  const recipient = String(cartData.customerEmail || '').trim()
  if (!recipient) {
    return { sent: false, reason: 'No customer email' }
  }

  try {
    const isConfigured = await EmailUtil.isConfigured()
    if (!isConfigured) {
      console.warn('Email not configured - abandoned cart reminder skipped')
      return { sent: false, reason: 'Email not configured' }
    }

    const html = generateAbandonedCartHTML(cartData)

    const result = await EmailUtil.send({
      to: recipient,
      subject: 'Your order is waiting for you!',
      html,
      emailType: 'abandoned_cart'
    })

    return result.success 
      ? { sent: true, messageId: result.messageId }
      : { sent: false, reason: result.error }
  } catch (error) {
    console.error('Error sending abandoned cart email:', error)
    return { sent: false, reason: error.message }
  }
}

// Update sendBulkCustomerNotification:
export async function sendBulkCustomerNotification(recipients, subject, html) {
  try {
    const isConfigured = await EmailUtil.isConfigured()
    if (!isConfigured) {
      return { sent: 0, failed: recipients.length, reason: 'Email not configured' }
    }

    const result = await EmailUtil.sendBulk(recipients, subject, html, {
      emailType: 'customer_notification'
    })

    return result
  } catch (error) {
    console.error('Error sending bulk notification:', error)
    return { sent: 0, failed: recipients.length, error: error.message }
  }
}

// NOTES:
// ======
// 1. All existing email generation functions remain unchanged
// 2. Only the sending mechanism changes
// 3. Rate limiting is handled automatically by EmailUtil
// 4. Email activity is logged automatically
// 5. Admin can switch between email providers without code changes
// 6. Environment variables still work as fallback for first-time setup

// BACKWARD COMPATIBILITY:
// If no dynamic configuration is set up, the system can fall back to env variables
// Update the getEmailConfiguration() to check env as fallback:

export async function getEmailConfigurationWithFallback() {
  // Try dynamic configuration first
  const dynamicConfig = await EmailUtil.getActiveConfiguration()
  if (dynamicConfig) {
    return dynamicConfig
  }

  // Fall back to environment variables
  if (process.env.SMTP_HOST) {
    return {
      type: 'karoo_smtp',
      smtp_host: process.env.SMTP_HOST,
      smtp_port: process.env.SMTP_PORT || 587,
      smtp_secure: process.env.SMTP_SECURE === 'true',
      email: process.env.SMTP_FROM,
      display_name: 'Restaurant'
    }
  }

  return null
}
