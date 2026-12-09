import EmailConfigurationModel from '../models/emailConfiguration.model.js'
import { getEmailService } from '../services/emailDynamic.service.js'
import { ApiError } from '../utils/response.js'

class EmailConfigurationController {
  // Get all email configurations
  static async listConfigurations(req, res) {
    try {
      const encryptionKey = process.env.EMAIL_ENCRYPTION_KEY || 'default-key'
      const configurations = await EmailConfigurationModel.getAllConfigurations(encryptionKey)
      
      res.json({
        success: true,
        data: configurations,
        count: configurations.length
      })
    } catch (error) {
      console.error('Error fetching configurations:', error)
      res.status(500).json({
        success: false,
        message: error.message
      })
    }
  }

  // Get single configuration
  static async getConfiguration(req, res) {
    try {
      const { id } = req.params
      const encryptionKey = process.env.EMAIL_ENCRYPTION_KEY || 'default-key'
      
      const configuration = await EmailConfigurationModel.getConfigurationById(id, encryptionKey)
      if (!configuration) {
        throw new ApiError(404, 'Email configuration not found')
      }

      // Don't expose sensitive credentials in response
      const hints = EmailConfigurationModel.credentialHints(configuration.encrypted_credentials)
      delete configuration.encrypted_credentials
      delete configuration.gmail_access_token
      delete configuration.gmail_refresh_token
      delete configuration.domain_password
      Object.assign(configuration, hints)

      res.json({
        success: true,
        data: configuration
      })
    } catch (error) {
      console.error('Error fetching configuration:', error)
      res.status(error.statusCode || 500).json({
        success: false,
        message: error.message
      })
    }
  }

  // Create new email configuration
  static async createConfiguration(req, res) {
    try {
      const {
        name,
        type,
        display_name,
        email,
        smtp_secure,
        username,
        password,
        reply_to,
        bcc_emails,
        rate_limit,
        rate_limit_window,
        test_mode
      } = req.body
      let { smtp_host, smtp_port } = req.body

      // Validation
      if (!name || !display_name || !email) {
        throw new ApiError(400, 'Name, display name, and email are required')
      }

      if (!EmailConfigurationModel.isValidType(type)) {
        throw new ApiError(400, 'Invalid email configuration type')
      }

      // Gmail is plain SMTP with an App Password; host/port default to Gmail's
      if (type === 'gmail') {
        smtp_host = smtp_host || 'smtp.gmail.com'
        smtp_port = smtp_port || 587
      }

      if (!smtp_host || !username || !password) {
        throw new ApiError(400, type === 'gmail'
          ? 'Gmail address and App Password are required'
          : 'SMTP host, username, and password are required for SMTP')
      }

      const encryptionKey = process.env.EMAIL_ENCRYPTION_KEY || 'default-key'
      
      const configuration = await EmailConfigurationModel.createConfiguration(
        {
          name,
          type,
          display_name,
          email,
          smtp_host,
          smtp_port,
          smtp_secure: smtp_secure ?? type !== 'gmail',
          password,
          reply_to,
          bcc_emails,
          rate_limit,
          rate_limit_window,
          test_mode
        },
        encryptionKey
      )

      // Clear service cache
      getEmailService().clearTransportCache()

      res.status(201).json({
        success: true,
        message: 'Email configuration created successfully',
        data: configuration
      })
    } catch (error) {
      console.error('Error creating configuration:', error)
      res.status(error.statusCode || 500).json({
        success: false,
        message: error.message
      })
    }
  }

  // Update email configuration
  static async updateConfiguration(req, res) {
    try {
      const { id } = req.params
      const encryptionKey = process.env.EMAIL_ENCRYPTION_KEY || 'default-key'

      // Verify configuration exists
      const existing = await EmailConfigurationModel.getConfigurationById(id, encryptionKey)
      if (!existing) {
        throw new ApiError(404, 'Email configuration not found')
      }

      if (req.body.type !== undefined && !EmailConfigurationModel.isValidType(req.body.type)) {
        throw new ApiError(400, 'Invalid email configuration type')
      }

      const updated = await EmailConfigurationModel.updateConfiguration(id, req.body, encryptionKey)

      // Clear service cache
      getEmailService().clearTransportCache(id)

      res.json({
        success: true,
        message: 'Email configuration updated successfully',
        data: updated
      })
    } catch (error) {
      console.error('Error updating configuration:', error)
      res.status(error.statusCode || 500).json({
        success: false,
        message: error.message
      })
    }
  }

  // Set as active configuration
  static async setActive(req, res) {
    try {
      const { id } = req.params
      const encryptionKey = process.env.EMAIL_ENCRYPTION_KEY || 'default-key'

      // Verify configuration exists
      const existing = await EmailConfigurationModel.getConfigurationById(id, encryptionKey)
      if (!existing) {
        throw new ApiError(404, 'Email configuration not found')
      }

      await EmailConfigurationModel.setActiveConfiguration(id)

      // Clear service cache
      getEmailService().clearTransportCache()

      res.json({
        success: true,
        message: 'Email configuration activated successfully'
      })
    } catch (error) {
      console.error('Error activating configuration:', error)
      res.status(error.statusCode || 500).json({
        success: false,
        message: error.message
      })
    }
  }

  // Set as primary configuration
  static async setPrimary(req, res) {
    try {
      const { id } = req.params
      const encryptionKey = process.env.EMAIL_ENCRYPTION_KEY || 'default-key'

      // Verify configuration exists
      const existing = await EmailConfigurationModel.getConfigurationById(id, encryptionKey)
      if (!existing) {
        throw new ApiError(404, 'Email configuration not found')
      }

      await EmailConfigurationModel.setPrimaryConfiguration(id)

      // Clear service cache
      getEmailService().clearTransportCache()

      res.json({
        success: true,
        message: 'Email configuration set as primary successfully'
      })
    } catch (error) {
      console.error('Error setting primary configuration:', error)
      res.status(error.statusCode || 500).json({
        success: false,
        message: error.message
      })
    }
  }

  // Delete configuration
  static async deleteConfiguration(req, res) {
    try {
      const { id } = req.params
      const encryptionKey = process.env.EMAIL_ENCRYPTION_KEY || 'default-key'

      // Verify configuration exists
      const existing = await EmailConfigurationModel.getConfigurationById(id, encryptionKey)
      if (!existing) {
        throw new ApiError(404, 'Email configuration not found')
      }

      // Prevent deletion of only active configuration
      const allConfigs = await EmailConfigurationModel.getAllConfigurations(encryptionKey)
      if (existing.is_active && allConfigs.length === 1) {
        throw new ApiError(400, 'Cannot delete the only active email configuration')
      }

      await EmailConfigurationModel.deleteConfiguration(id)

      // Clear service cache
      getEmailService().clearTransportCache(id)

      res.json({
        success: true,
        message: 'Email configuration deleted successfully'
      })
    } catch (error) {
      console.error('Error deleting configuration:', error)
      res.status(error.statusCode || 500).json({
        success: false,
        message: error.message
      })
    }
  }

  // Test email configuration
  static async testConfiguration(req, res) {
    try {
      const { id } = req.params
      const { recipientEmail } = req.body

      if (!recipientEmail || !recipientEmail.includes('@')) {
        throw new ApiError(400, 'Valid recipient email is required')
      }

      const emailService = getEmailService()
      const result = await emailService.testEmailConfiguration(id, recipientEmail)

      res.json({
        success: true,
        message: 'Test email sent successfully',
        data: result
      })
    } catch (error) {
      console.error('Error testing configuration:', error)
      res.status(error.statusCode || 500).json({
        success: false,
        message: error.message
      })
    }
  }

  // Get email activity log
  static async getActivityLog(req, res) {
    try {
      const { id } = req.params
      const { limit = 50, offset = 0 } = req.query

      const encryptionKey = process.env.EMAIL_ENCRYPTION_KEY || 'default-key'
      
      // Verify configuration exists
      const existing = await EmailConfigurationModel.getConfigurationById(id, encryptionKey)
      if (!existing) {
        throw new ApiError(404, 'Email configuration not found')
      }

      const emailService = getEmailService()
      const logs = await emailService.getEmailHistory(id, parseInt(limit), parseInt(offset))

      res.json({
        success: true,
        data: logs,
        count: logs.length
      })
    } catch (error) {
      console.error('Error fetching activity log:', error)
      res.status(error.statusCode || 500).json({
        success: false,
        message: error.message
      })
    }
  }

  // Get email status
  static async getEmailStatus(req, res) {
    try {
      const { logId } = req.params

      const emailService = getEmailService()
      const status = await emailService.getEmailStatus(logId)

      if (!status) {
        throw new ApiError(404, 'Email log not found')
      }

      res.json({
        success: true,
        data: status
      })
    } catch (error) {
      console.error('Error fetching email status:', error)
      res.status(error.statusCode || 500).json({
        success: false,
        message: error.message
      })
    }
  }
}

export default EmailConfigurationController
