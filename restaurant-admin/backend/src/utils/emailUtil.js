/**
 * Email Utility Helper
 * Provides backward compatibility and helper methods for email sending
 */

import { getEmailService } from './emailDynamic.service.js'
import config from '../config/index.js'

class EmailUtil {
  /**
   * Send email with automatic HTML generation
   * @param {Object} options - Email options
   * @param {string} options.to - Recipient email
   * @param {string} options.subject - Email subject
   * @param {string} options.html - HTML content
   * @param {string} options.text - Text fallback
   * @param {string} options.emailType - Type for tracking (order_status, abandoned_cart, etc)
   * @param {string} options.configId - Specific configuration to use (optional)
   * @returns {Promise<{success: boolean, messageId?: string, error?: string}>}
   */
  static async send(options) {
    try {
      if (!options.to || !options.subject || (!options.html && !options.text)) {
        throw new Error('Email requires: to, subject, and either html or text')
      }

      const emailService = getEmailService()
      const result = await emailService.sendEmail({
        to: options.to,
        subject: options.subject,
        html: options.html,
        text: options.text || options.html?.replace(/<[^>]*>/g, ''),
        cc: options.cc,
        bcc: options.bcc,
        replyTo: options.replyTo,
        emailType: options.emailType || 'general',
        headers: options.headers
      }, options.configId)

      return { success: true, ...result }
    } catch (error) {
      console.error('Email sending failed:', error)
      return { success: false, error: error.message }
    }
  }

  /**
   * Send bulk emails
   * @param {Array} recipients - Array of recipient emails
   * @param {string} subject - Email subject
   * @param {string} html - HTML template
   * @param {Object} options - Additional options
   * @returns {Promise<{sent: number, failed: number, errors: Array}>}
   */
  static async sendBulk(recipients, subject, html, options = {}) {
    const results = { sent: 0, failed: 0, errors: [] }

    for (const to of recipients) {
      try {
        const result = await this.send({
          to,
          subject,
          html,
          ...options
        })

        if (result.success) {
          results.sent++
        } else {
          results.failed++
          results.errors.push({ email: to, error: result.error })
        }
      } catch (error) {
        results.failed++
        results.errors.push({ email: to, error: error.message })
      }
    }

    return results
  }

  /**
   * Get current active email configuration
   * @returns {Promise<Object|null>}
   */
  static async getActiveConfiguration() {
    try {
      const encryptionKey = process.env.EMAIL_ENCRYPTION_KEY || 'default-key'
      const EmailConfigurationModel = (await import('../models/emailConfiguration.model.js')).default
      return await EmailConfigurationModel.getActiveConfiguration(encryptionKey)
    } catch (error) {
      console.error('Failed to get active configuration:', error)
      return null
    }
  }

  /**
   * Get current primary email configuration
   * @returns {Promise<Object|null>}
   */
  static async getPrimaryConfiguration() {
    try {
      const encryptionKey = process.env.EMAIL_ENCRYPTION_KEY || 'default-key'
      const EmailConfigurationModel = (await import('../models/emailConfiguration.model.js')).default
      return await EmailConfigurationModel.getPrimaryConfiguration(encryptionKey)
    } catch (error) {
      console.error('Failed to get primary configuration:', error)
      return null
    }
  }

  /**
   * Check if email sending is properly configured
   * @returns {Promise<boolean>}
   */
  static async isConfigured() {
    const config = await this.getActiveConfiguration()
    return !!config
  }

  /**
   * Format email HTML with common styling
   * @param {string} content - Main content
   * @param {Object} branding - Branding options
   * @returns {string} Formatted HTML
   */
  static formatEmailTemplate(content, branding = {}) {
    const {
      title = 'Restaurant Ordering Management',
      logo = '',
      companyName = 'Restaurant',
      year = new Date().getFullYear()
    } = branding

    return `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="UTF-8">
        <style>
          body { font-family: Arial, sans-serif; color: #333; line-height: 1.6; }
          .container { max-width: 600px; margin: 0 auto; }
          .header { background-color: #f8f9fa; padding: 20px; text-align: center; }
          .content { padding: 20px; }
          .footer { background-color: #f8f9fa; padding: 20px; text-align: center; font-size: 12px; color: #666; }
          .button { display: inline-block; padding: 10px 20px; background-color: #007bff; color: white; text-decoration: none; border-radius: 5px; }
          .alert { padding: 10px; border-left: 4px solid #ffc107; background-color: #fffbea; }
          .success { border-color: #28a745; background-color: #f1f8f4; color: #155724; }
          .error { border-color: #dc3545; background-color: #fef5f5; color: #721c24; }
        </style>
      </head>
      <body>
        <div class="container">
          <div class="header">
            ${logo ? `<img src="${logo}" alt="${companyName}" style="max-width: 150px; margin-bottom: 10px;">` : ''}
            <h2>${title}</h2>
          </div>
          <div class="content">
            ${content}
          </div>
          <div class="footer">
            <p>&copy; ${year} ${companyName}. All rights reserved.</p>
            <p>This is an automated message, please do not reply to this email.</p>
          </div>
        </div>
      </body>
      </html>
    `
  }

  /**
   * Send password reset email
   * @param {string} email - User email
   * @param {string} resetLink - Password reset link
   * @returns {Promise<Object>}
   */
  static async sendPasswordReset(email, resetLink) {
    const html = this.formatEmailTemplate(`
      <h3>Password Reset Request</h3>
      <p>You have requested to reset your password. Click the button below to continue:</p>
      <p style="text-align: center; margin: 20px 0;">
        <a href="${resetLink}" class="button">Reset Password</a>
      </p>
      <p>This link will expire in 1 hour.</p>
      <p>If you did not request this, please ignore this email.</p>
    `)

    return this.send({
      to: email,
      subject: 'Password Reset Request',
      html,
      emailType: 'password_reset'
    })
  }

  /**
   * Send welcome email
   * @param {string} email - User email
   * @param {string} name - User name
   * @returns {Promise<Object>}
   */
  static async sendWelcome(email, name) {
    const html = this.formatEmailTemplate(`
      <h3>Welcome, ${name}!</h3>
      <p>Your account has been successfully created.</p>
      <p>You can now log in to your dashboard and start managing your restaurant orders.</p>
      <p style="text-align: center; margin: 20px 0;">
        <a href="${process.env.VITE_API_ORIGIN || 'http://localhost:5000'}/login" class="button">Go to Dashboard</a>
      </p>
    `)

    return this.send({
      to: email,
      subject: `Welcome to Restaurant OMS, ${name}!`,
      html,
      emailType: 'welcome'
    })
  }

  /**
   * Test email configuration by sending test email
   * @param {string} recipientEmail - Test recipient email
   * @returns {Promise<Object>}
   */
  static async sendTestEmail(recipientEmail) {
    const html = this.formatEmailTemplate(`
      <div class="alert success">
        <strong>✓ Test Successful!</strong>
        <p>Your email configuration is working correctly.</p>
        <p>You can now use this configuration to send emails from your restaurant system.</p>
      </div>
    `)

    return this.send({
      to: recipientEmail,
      subject: 'Test Email from Restaurant OMS',
      html,
      emailType: 'test'
    })
  }
}

export default EmailUtil
