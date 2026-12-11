import nodemailer from 'nodemailer'
import EmailConfigurationModel from '../models/emailConfiguration.model.js'
import config from '../config/index.js'
import pool from '../config/database.js'

class DynamicEmailService {
  constructor(encryptionKey) {
    this.encryptionKey = encryptionKey || process.env.EMAIL_ENCRYPTION_KEY || 'default-key'
    this.transports = new Map()
  }

  async getTransport(configId = null) {
    // Try to use specified config, fallback to active, then primary
    let emailConfig = null
    
    if (configId) {
      emailConfig = await EmailConfigurationModel.getConfigurationById(configId, this.encryptionKey)
    } else {
      emailConfig = await EmailConfigurationModel.getActiveConfiguration(this.encryptionKey)
      if (!emailConfig) {
        emailConfig = await EmailConfigurationModel.getPrimaryConfiguration(this.encryptionKey)
      }
    }

    if (!emailConfig) {
      throw new Error('No email configuration found. Please configure email settings in admin dashboard.')
    }

    // Return cached transport if available
    const cacheKey = emailConfig.id
    if (this.transports.has(cacheKey)) {
      return { transport: this.transports.get(cacheKey), config: emailConfig }
    }

    const transport = nodemailer.createTransport(this._createSMTPTransport(emailConfig))
    this.transports.set(cacheKey, transport)
    
    return { transport, config: emailConfig }
  }

  _createSMTPTransport(emailConfig) {
    if (!emailConfig.smtp_host) {
      throw new Error('SMTP configuration is incomplete')
    }

    const credentials = emailConfig.encrypted_credentials || {}
    if (!credentials.password) {
      throw new Error(
        credentials.decryptFailed
          ? 'Saved email credentials cannot be decrypted. EMAIL_ENCRYPTION_KEY on this server differs from the key used when the configuration was saved. Edit the configuration and re-enter the password.'
          : 'Email password is missing. Edit the configuration and enter the password.'
      )
    }
    const auth = { user: credentials.username || emailConfig.email, pass: credentials.password }

    return {
      host: emailConfig.smtp_host,
      port: emailConfig.smtp_port || 587,
      secure: Boolean(emailConfig.smtp_secure),
      connectionTimeout: 10000,
      greetingTimeout: 10000,
      socketTimeout: 20000,
      // Gmail has a valid certificate; custom domains may present a hosting-provider cert
      ...(emailConfig.type === 'gmail' ? {} : { tls: { rejectUnauthorized: false } }),
      auth,
      logger: process.env.NODE_ENV === 'development'
    }
  }

  async sendEmail(options, configId = null) {
    try {
      // Check rate limit
      const rateLimitConfig = configId ? 
        await EmailConfigurationModel.getConfigurationById(configId, this.encryptionKey) :
        await EmailConfigurationModel.getActiveConfiguration(this.encryptionKey)

      if (rateLimitConfig) {
        const { isLimited } = await EmailConfigurationModel.checkRateLimit(rateLimitConfig.id, this.encryptionKey)
        if (isLimited) {
          throw new Error('Email rate limit exceeded. Please try again later.')
        }
      }

      const { transport, config: emailConfig } = await this.getTransport(configId)

      // Log email activity
      const logId = await EmailConfigurationModel.logEmailActivity(
        emailConfig.id,
        options.to,
        options.subject,
        options.emailType || 'general',
        'pending'
      )

      // Prepare email
      const mailOptions = {
        from: options.from || `${emailConfig.display_name} <${emailConfig.email}>`,
        to: options.to,
        subject: options.subject,
        html: options.html,
        text: options.text,
        cc: options.cc,
        bcc: options.bcc || emailConfig.bcc_emails,
        replyTo: options.replyTo || emailConfig.reply_to,
        headers: options.headers
      }

      // Send email
      const result = await transport.sendMail(mailOptions)
      
      // Record rate limit
      await EmailConfigurationModel.recordRateLimit(emailConfig.id)

      // Update activity log
      await EmailConfigurationModel.updateEmailActivityStatus(logId.id, 'sent')

      return {
        success: true,
        messageId: result.messageId,
        logId: logId.id,
        configId: emailConfig.id
      }
    } catch (error) {
      console.error('Email sending error:', error)
      
      // Try to log the error
      if (configId) {
        try {
          const logId = await EmailConfigurationModel.logEmailActivity(
            configId,
            options.to,
            options.subject,
            options.emailType || 'general',
            'failed',
            error.message
          )
        } catch (logError) {
          console.error('Failed to log email error:', logError)
        }
      }

      throw error
    }
  }

  async testEmailConfiguration(configId, recipientEmail) {
    try {
      const result = await this.sendEmail(
        {
          to: recipientEmail,
          subject: 'Test Email from Restaurant OMS',
          html: '<h1>Test Email</h1><p>This is a test email to verify your email configuration is working correctly.</p>',
          text: 'This is a test email to verify your email configuration is working correctly.',
          emailType: 'test'
        },
        configId
      )

      await EmailConfigurationModel.testConfiguration(configId, this.encryptionKey, recipientEmail)
      
      return result
    } catch (error) {
      console.error('Email test failed:', error)
      throw error
    }
  }

  clearTransportCache(configId = null) {
    if (configId) {
      this.transports.delete(configId)
    } else {
      this.transports.clear()
    }
  }

  async getEmailStatus(logId) {
    try {
      const query = 'SELECT * FROM email_activity_logs WHERE id = ?'
      const [results] = await pool.query(query, [logId])
      return results?.[0] || null
    } catch (error) {
      throw error
    }
  }

  async getEmailHistory(configId, limit = 50, offset = 0) {
    try {
      const query = `
        SELECT * FROM email_activity_logs 
        WHERE configuration_id = ? 
        ORDER BY created_at DESC 
        LIMIT ? OFFSET ?
      `
      const [results] = await pool.query(query, [configId, limit, offset])
      return results || []
    } catch (error) {
      throw error
    }
  }
}

// Create a singleton instance
let emailService = null

export function initializeEmailService(encryptionKey) {
  emailService = new DynamicEmailService(encryptionKey)
  return emailService
}

export function getEmailService() {
  if (!emailService) {
    emailService = new DynamicEmailService()
  }
  return emailService
}

export default DynamicEmailService
