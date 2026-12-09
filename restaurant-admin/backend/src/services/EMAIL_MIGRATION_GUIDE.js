/**
 * Integration Guide: Using Dynamic Email Service
 * 
 * This guide shows how to migrate from static SMTP config to dynamic email configuration.
 */

/**
 * OLD WAY (Static env-based SMTP):
 * 
 * import nodemailer from 'nodemailer'
 * import config from '../config/index.js'
 * 
 * function getTransporter() {
 *   return nodemailer.createTransport({
 *     host: config.smtp.host,
 *     port: config.smtp.port,
 *     secure: config.smtp.secure,
 *     auth: { user: config.smtp.user, pass: config.smtp.password }
 *   })
 * }
 * 
 * await getTransporter().sendMail({ to, subject, html })
 */

/**
 * NEW WAY (Dynamic email configuration):
 * 
 * import { getEmailService } from '../services/emailDynamic.service.js'
 * 
 * const emailService = getEmailService()
 * await emailService.sendEmail({
 *   to: 'customer@example.com',
 *   subject: 'Your Order Status',
 *   html: '<h1>Order Confirmed</h1>',
 *   emailType: 'order_status'
 * })
 */

// STEP 1: Update orderNotification.service.js
// Replace the getTransporter() function with dynamic service call

export const MIGRATION_STEPS = `
1. Import the email service instead of nodemailer:
   import { getEmailService } from '../services/emailDynamic.service.js'

2. Replace function calls:
   BEFORE: const transporter = getTransporter()
           await transporter.sendMail({ to, subject, html })
   
   AFTER:  const emailService = getEmailService()
           await emailService.sendEmail({ to, subject, html, emailType: 'order_status' })

3. Add email type for tracking:
   - order_status: Order status updates
   - abandoned_cart: Abandoned cart reminders
   - customer_notification: General customer notifications
   - promotional: Marketing emails
   - test: Test emails

4. No code changes needed for email generation logic
   The service automatically handles:
   - Configuration selection (active/primary)
   - Rate limiting
   - Activity logging
   - Retry logic
   - Multi-provider support
`

export const EXAMPLE_MIGRATION = `
// OLD CODE in orderNotification.service.js:
export async function sendOrderStatusEmail(order) {
  const transporter = getTransporter()
  if (!transporter) return { sent: false }
  
  const result = await transporter.sendMail({
    to: order.customerEmail,
    subject: 'Order Status Update',
    html: generateEmailHtml(order)
  })
  return { sent: true, messageId: result.messageId }
}

// NEW CODE:
import { getEmailService } from '../services/emailDynamic.service.js'

export async function sendOrderStatusEmail(order) {
  try {
    const emailService = getEmailService()
    const result = await emailService.sendEmail({
      to: order.customerEmail,
      subject: 'Order Status Update',
      html: generateEmailHtml(order),
      emailType: 'order_status'
    })
    return { sent: true, messageId: result.messageId }
  } catch (error) {
    console.error('Failed to send order email:', error)
    return { sent: false, error: error.message }
  }
}
`

export const ENVIRONMENT_SETUP = `
Add to your .env file:

# Email Configuration Encryption Key
EMAIL_ENCRYPTION_KEY=your-32-char-secret-key-here-change-this

# Gmail OAuth (optional, for Gmail configuration)
GMAIL_CLIENT_ID=your-gmail-client-id
GMAIL_CLIENT_SECRET=your-gmail-client-secret

# Default SMTP (can be overridden in dashboard)
SMTP_HOST=
SMTP_PORT=587
SMTP_SECURE=true
SMTP_USER=
SMTP_PASSWORD=
SMTP_FROM=noreply@restaurant.local
`

export const DATABASE_SETUP = `
Run the migration to create email configuration tables:

1. Execute: restaurant-admin/backend/src/database/migrations/035_email_configurations.sql

2. Verify tables created:
   - email_configurations: Stores different email provider configs
   - email_activity_logs: Logs all sent/failed emails
   - email_rate_limits: Tracks email sending rate limits

3. Tables support:
   - Multiple email configurations (Gmail, Domain email, Karoo SMTP)
   - Easy switching between providers
   - Activity tracking and logging
   - Rate limiting per provider
   - Admin dashboard management
`

export const API_ENDPOINTS = `
Email Configuration Endpoints:

GET  /api/email/configurations          → List all email configurations
GET  /api/email/configurations/:id      → Get specific configuration
POST /api/email/configurations          → Create new configuration
PUT  /api/email/configurations/:id      → Update configuration
POST /api/email/configurations/:id/activate    → Set as active
POST /api/email/configurations/:id/set-primary → Set as primary
DELETE /api/email/configurations/:id    → Delete configuration
POST /api/email/configurations/:id/test → Send test email
GET  /api/email/configurations/:id/activity-log → Email history
GET  /api/email-status/:logId           → Check email status
`

export const CONFIGURATION_EXAMPLES = `
CREATE GMAIL CONFIGURATION:
POST /api/email/configurations
{
  "name": "Company Gmail",
  "type": "gmail",
  "display_name": "Restaurant Orders",
  "email": "orders@gmail.com",
  "gmail_access_token": "ya29.a0AfH6SMBx...",
  "gmail_refresh_token": "1//...",
  "reply_to": "support@restaurant.com",
  "bcc_emails": "admin@restaurant.com"
}

CREATE DOMAIN EMAIL CONFIGURATION:
POST /api/email/configurations
{
  "name": "Company Domain",
  "type": "domain",
  "display_name": "Restaurant Notifications",
  "email": "noreply@restaurant.com",
  "smtp_host": "mail.restaurant.com",
  "smtp_port": 587,
  "smtp_secure": true,
  "username": "noreply@restaurant.com",
  "password": "encrypted_password",
  "rate_limit": 100,
  "rate_limit_window": 3600
}

CREATE KAROO SMTP CONFIGURATION:
POST /api/email/configurations
{
  "name": "Karoo SMTP",
  "type": "karoo_smtp",
  "display_name": "Restaurant Notifications",
  "email": "noreply@restaurant.local",
  "smtp_host": "smtp.karoo.com",
  "smtp_port": 587,
  "smtp_secure": true,
  "username": "your-username",
  "password": "encrypted_password"
}
`
