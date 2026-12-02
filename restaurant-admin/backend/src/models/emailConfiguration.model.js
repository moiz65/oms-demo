import pool from '../config/database.js'
import { v4 as uuidv4 } from 'uuid'
import crypto from 'crypto'

const ENCRYPTION_ALGORITHM = 'aes-256-gcm'

// API types are 'smtp' and 'gmail'; the DB ENUM stores SMTP as 'domain'.
// Legacy 'karoo_smtp' rows are treated as plain SMTP.
const API_TO_DB_TYPE = { smtp: 'domain', gmail: 'gmail' }
const DB_TO_API_TYPE = { domain: 'smtp', karoo_smtp: 'smtp', gmail: 'gmail' }
const API_TYPES = Object.keys(API_TO_DB_TYPE)

class EmailConfigurationModel {
  static normalizeConfigForResponse(config) {
    if (!config) return config
    if (config.type) {
      config.type = this.mapTypeFromDatabase(config.type)
    } else if (config.smtp_host) {
      // Rows saved before the smtp/domain mapping have an empty ENUM value
      config.type = 'smtp'
    }
    return config
  }

  static mapTypeToDatabase(apiType) {
    return API_TO_DB_TYPE[apiType] || apiType
  }

  static mapTypeFromDatabase(dbType) {
    return DB_TO_API_TYPE[dbType] || dbType
  }

  static isValidType(type) {
    return API_TYPES.includes(type)
  }

  // Non-secret credential details the edit form needs; secrets are never returned
  static credentialHints(credentials = {}) {
    return {
      username: credentials.username || '',
      has_password: Boolean(credentials.password)
    }
  }

  // Blank values keep the stored credential (used when editing)
  static buildCredentials({ username, password }, existing = {}) {
    return {
      username: username || existing.username,
      password: password || existing.password
    }
  }

  static encryptCredentials(credentials, encryptionKey) {
    if (!encryptionKey) return credentials
    
    try {
      const iv = crypto.randomBytes(16)
      const cipher = crypto.createCipheriv(ENCRYPTION_ALGORITHM, Buffer.from(encryptionKey.padEnd(32, '0')).slice(0, 32), iv)
      
      let encrypted = cipher.update(JSON.stringify(credentials), 'utf8', 'hex')
      encrypted += cipher.final('hex')
      
      const authTag = cipher.getAuthTag()
      
      return {
        iv: iv.toString('hex'),
        encryptedData: encrypted,
        authTag: authTag.toString('hex')
      }
    } catch (error) {
      console.error('Encryption error:', error)
      return credentials
    }
  }

  static decryptCredentials(encryptedData, encryptionKey) {
    if (!encryptionKey || !encryptedData?.iv) return encryptedData
    
    try {
      const iv = Buffer.from(encryptedData.iv, 'hex')
      const authTag = Buffer.from(encryptedData.authTag, 'hex')
      const decipher = crypto.createDecipheriv(
        ENCRYPTION_ALGORITHM,
        Buffer.from(encryptionKey.padEnd(32, '0')).slice(0, 32),
        iv
      )
      
      decipher.setAuthTag(authTag)
      let decrypted = decipher.update(encryptedData.encryptedData, 'hex', 'utf8')
      decrypted += decipher.final('utf8')
      
      return JSON.parse(decrypted)
    } catch (error) {
      console.error('[EMAIL] Could not decrypt saved credentials - EMAIL_ENCRYPTION_KEY differs from the key used when they were saved:', error.message)
      return { decryptFailed: true }
    }
  }

  static async createConfiguration(data, encryptionKey) {
    try {
      const id = uuidv4()
      const {
        name,
        type = 'gmail',
        display_name,
        email,
        smtp_host,
        smtp_port,
        smtp_secure = true,
        gmail_access_token,
        gmail_refresh_token,
        reply_to = null,
        bcc_emails = null,
        rate_limit = 100,
        rate_limit_window = 3600,
        test_mode = false
      } = data

      // Validate required fields
      if (!name || !display_name || !email) {
        throw new Error('Name, display name, and email are required')
      }

      let encryptedCredentials = null
      const credentials = this.buildCredentials(data)
      if (Object.values(credentials).some(Boolean)) {
        encryptedCredentials = this.encryptCredentials(credentials, encryptionKey)
      }

      const dbType = this.mapTypeToDatabase(type)

      const query = `
        INSERT INTO email_configurations (
          id, name, type, display_name, email, smtp_host, smtp_port, smtp_secure,
          encrypted_credentials, gmail_access_token, gmail_refresh_token,
          reply_to, bcc_emails, rate_limit, rate_limit_window, test_mode
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `

      const values = [
        id, name, dbType, display_name, email, smtp_host || null, smtp_port || null,
        smtp_secure ? 1 : 0, encryptedCredentials ? JSON.stringify(encryptedCredentials) : null,
        gmail_access_token || null, gmail_refresh_token || null,
        reply_to || null, bcc_emails || null, rate_limit, rate_limit_window, test_mode ? 1 : 0
      ]

      await pool.query(query, values)
      return { id, name, type, display_name, email }
    } catch (error) {
      throw error
    }
  }

  static async getConfigurationById(id, encryptionKey) {
    try {
      const query = 'SELECT * FROM email_configurations WHERE id = ?'
      const [results] = await pool.query(query, [id])
      
      if (!results || results.length === 0) return null
      
      const config = results[0]
      if (config.encrypted_credentials) {
        config.encrypted_credentials = this.decryptCredentials(
          JSON.parse(config.encrypted_credentials),
          encryptionKey
        )
      }
      return this.normalizeConfigForResponse(config)
    } catch (error) {
      throw error
    }
  }

  static async getActiveConfiguration(encryptionKey) {
    try {
      const query = 'SELECT * FROM email_configurations WHERE is_active = 1 LIMIT 1'
      const [results] = await pool.query(query)
      
      if (!results || results.length === 0) return null
      
      const config = results[0]
      if (config.encrypted_credentials) {
        config.encrypted_credentials = this.decryptCredentials(
          JSON.parse(config.encrypted_credentials),
          encryptionKey
        )
      }
      return this.normalizeConfigForResponse(config)
    } catch (error) {
      throw error
    }
  }

  static async getPrimaryConfiguration(encryptionKey) {
    try {
      const query = 'SELECT * FROM email_configurations WHERE is_primary = 1 LIMIT 1'
      const [results] = await pool.query(query)
      
      if (!results || results.length === 0) return null
      
      const config = results[0]
      if (config.encrypted_credentials) {
        config.encrypted_credentials = this.decryptCredentials(
          JSON.parse(config.encrypted_credentials),
          encryptionKey
        )
      }
      return this.normalizeConfigForResponse(config)
    } catch (error) {
      throw error
    }
  }

  static async getAllConfigurations(encryptionKey) {
    try {
      const query = 'SELECT * FROM email_configurations ORDER BY is_active DESC, is_primary DESC, created_at DESC'
      const [results] = await pool.query(query)
      
      if (!results || results.length === 0) return []
      
      return results.map(config => {
        let credentials = {}
        if (config.encrypted_credentials) {
          credentials = this.decryptCredentials(
            JSON.parse(config.encrypted_credentials),
            encryptionKey
          )
        }
        // Don't expose sensitive data in list
        delete config.encrypted_credentials
        delete config.gmail_access_token
        delete config.gmail_refresh_token
        delete config.domain_password
        return this.normalizeConfigForResponse({ ...config, ...this.credentialHints(credentials) })
      })
    } catch (error) {
      throw error
    }
  }

  static async updateConfiguration(id, data, encryptionKey) {
    try {
      const {
        name,
        type,
        display_name,
        email,
        smtp_host,
        smtp_port,
        smtp_secure,
        reply_to,
        bcc_emails,
        rate_limit,
        rate_limit_window
      } = data

      const existing = await this.getConfigurationById(id, encryptionKey)
      if (!existing) throw new Error('Configuration not found')

      let updates = []
      let values = []

      if (name !== undefined) {
        updates.push('name = ?')
        values.push(name)
      }
      if (type !== undefined) {
        if (!this.isValidType(type)) {
          throw new Error('Invalid email configuration type. Must be: smtp or gmail')
        }
        updates.push('type = ?')
        values.push(this.mapTypeToDatabase(type))
      }
      if (display_name !== undefined) {
        updates.push('display_name = ?')
        values.push(display_name)
      }
      if (email !== undefined) {
        updates.push('email = ?')
        values.push(email)
      }
      if (smtp_host !== undefined) {
        updates.push('smtp_host = ?')
        values.push(smtp_host)
      }
      if (smtp_port !== undefined) {
        updates.push('smtp_port = ?')
        values.push(smtp_port)
      }
      if (smtp_secure !== undefined) {
        updates.push('smtp_secure = ?')
        values.push(smtp_secure ? 1 : 0)
      }
      if (data.username || data.password) {
        const existingCredentials = existing.encrypted_credentials || {}
        const credentials = this.buildCredentials(data, existingCredentials)
        updates.push('encrypted_credentials = ?')
        values.push(JSON.stringify(this.encryptCredentials(credentials, encryptionKey)))
      }
      if (reply_to !== undefined) {
        updates.push('reply_to = ?')
        values.push(reply_to || null)
      }
      if (bcc_emails !== undefined) {
        updates.push('bcc_emails = ?')
        values.push(bcc_emails || null)
      }
      if (rate_limit !== undefined) {
        updates.push('rate_limit = ?')
        values.push(rate_limit)
      }
      if (rate_limit_window !== undefined) {
        updates.push('rate_limit_window = ?')
        values.push(rate_limit_window)
      }

      updates.push('updated_at = CURRENT_TIMESTAMP')
      values.push(id)

      const query = `UPDATE email_configurations SET ${updates.join(', ')} WHERE id = ?`
      await pool.query(query, values)
      
      // Return the updated configuration without secrets
      const [results] = await pool.query('SELECT * FROM email_configurations WHERE id = ?', [id])
      if (!results || results.length === 0) return { id }
      
      const config = results[0]
      let credentials = {}
      if (config.encrypted_credentials) {
        credentials = this.decryptCredentials(JSON.parse(config.encrypted_credentials), encryptionKey)
      }
      delete config.encrypted_credentials
      delete config.gmail_access_token
      delete config.gmail_refresh_token
      return this.normalizeConfigForResponse({ ...config, ...this.credentialHints(credentials) })
    } catch (error) {
      throw error
    }
  }

  static async setActiveConfiguration(id) {
    try {
      // Deactivate all first
      await pool.query('UPDATE email_configurations SET is_active = 0')
      
      // Activate the selected one
      await pool.query('UPDATE email_configurations SET is_active = 1 WHERE id = ?', [id])
      return { success: true, id }
    } catch (error) {
      throw error
    }
  }

  static async setPrimaryConfiguration(id) {
    try {
      // Remove primary from all first
      await pool.query('UPDATE email_configurations SET is_primary = 0')
      
      // Set as primary
      await pool.query('UPDATE email_configurations SET is_primary = 1 WHERE id = ?', [id])
      return { success: true, id }
    } catch (error) {
      throw error
    }
  }

  static async deleteConfiguration(id) {
    try {
      const query = 'DELETE FROM email_configurations WHERE id = ?'
      await pool.query(query, [id])
      return { success: true, id }
    } catch (error) {
      throw error
    }
  }

  static async logEmailActivity(configId, emailTo, subject, emailType, status = 'pending', errorMessage = null) {
    try {
      const id = uuidv4()
      const query = `
        INSERT INTO email_activity_logs (id, configuration_id, email_to, email_subject, email_type, status, error_message)
        VALUES (?, ?, ?, ?, ?, ?, ?)
      `
      
      await pool.query(query, [id, configId, emailTo, subject, emailType, status, errorMessage])
      return { id }
    } catch (error) {
      throw error
    }
  }

  static async updateEmailActivityStatus(logId, status, errorMessage = null) {
    try {
      const updates = ['status = ?', 'updated_at = CURRENT_TIMESTAMP']
      const values = [status]
      
      if (status === 'sent') {
        updates.push('sent_at = CURRENT_TIMESTAMP')
      }
      if (errorMessage) {
        updates.push('error_message = ?')
        values.push(errorMessage)
      }
      
      values.push(logId)

      const query = `UPDATE email_activity_logs SET ${updates.join(', ')} WHERE id = ?`
      await pool.query(query, values)
      return { id: logId, status }
    } catch (error) {
      throw error
    }
  }

  static async recordRateLimit(configId) {
    try {
      const now = new Date()
      now.setSeconds(0)
      now.setMilliseconds(0)
      
      const windowStart = now.toISOString().slice(0, 19).replace('T', ' ')
      const id = uuidv4()

      const query = `
        INSERT INTO email_rate_limits (id, configuration_id, window_start, email_count)
        VALUES (?, ?, ?, 1)
        ON DUPLICATE KEY UPDATE email_count = email_count + 1
      `
      await pool.query(query, [id, configId, windowStart])
    } catch (error) {
      throw error
    }
  }

  static async checkRateLimit(configId, encryptionKey) {
    try {
      const config = await this.getConfigurationById(configId, encryptionKey)
      if (!config) return false

      const now = new Date()
      now.setSeconds(0)
      now.setMilliseconds(0)
      
      const windowStart = new Date(now.getTime() - config.rate_limit_window * 1000)
      const windowStartStr = windowStart.toISOString().slice(0, 19).replace('T', ' ')

      const query = `
        SELECT SUM(email_count) as total_sent
        FROM email_rate_limits
        WHERE configuration_id = ? AND window_start > ?
      `
      const [results] = await pool.query(query, [configId, windowStartStr])
      
      const totalSent = results?.[0]?.total_sent || 0
      const isLimited = totalSent >= config.rate_limit
      
      return { isLimited, totalSent, limit: config.rate_limit }
    } catch (error) {
      throw error
    }
  }

  static async testConfiguration(id, encryptionKey, recipientEmail) {
    try {
      const config = await this.getConfigurationById(id, encryptionKey)
      if (!config) throw new Error('Configuration not found')

      const query = `
        UPDATE email_configurations 
        SET last_tested_at = CURRENT_TIMESTAMP, last_tested_success = 1
        WHERE id = ?
      `
      await pool.query(query, [id])
      return { success: true, message: 'Test email sent successfully' }
    } catch (error) {
      throw error
    }
  }
}

export default EmailConfigurationModel
