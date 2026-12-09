/**
 * Email Configuration Setup Script
 * 
 * This script automatically creates Gmail and SMTP configurations
 * Run this once during setup to get started immediately
 * 
 * File: restaurant-admin/backend/src/scripts/setupEmailConfig.js
 */

import pool from '../config/database.js'
import EmailConfigurationModel from '../models/emailConfiguration.model.js'
import { v4 as uuidv4 } from 'uuid'

const ENCRYPTION_KEY = process.env.EMAIL_ENCRYPTION_KEY || 'default-key-change-in-production'

async function setupEmailConfigurations() {
  console.log('\n📧 Setting up Email Configurations...\n')

  try {
    // Check if configurations already exist
    const existingConfigs = await new Promise((resolve, reject) => {
      pool.query('SELECT COUNT(*) as count FROM email_configurations WHERE type IN ("gmail", "smtp")', (error, results) => {
        if (error) return reject(error)
        resolve(results[0].count)
      })
    })

    if (existingConfigs > 0) {
      console.log('✅ Email configurations already exist. Skipping setup.\n')
      return
    }

    // 1. Create Gmail Configuration (from .env if available)
    if (process.env.GMAIL_CLIENT_ID || process.env.GMAIL_ACCESS_TOKEN) {
      console.log('📧 Creating Gmail configuration...')
      
      await EmailConfigurationModel.createConfiguration(
        {
          name: 'Gmail',
          type: 'gmail',
          display_name: 'Restaurant Orders',
          email: process.env.VITE_ADMIN_EMAIL || 'admin@restaurant.local',
          gmail_access_token: process.env.GMAIL_ACCESS_TOKEN || '',
          gmail_refresh_token: process.env.GMAIL_REFRESH_TOKEN || '',
          reply_to: process.env.GMAIL_REPLY_TO || '',
          rate_limit: 100,
          rate_limit_window: 3600,
          test_mode: false
        },
        ENCRYPTION_KEY
      )
      
      console.log('✅ Gmail configuration created')
    }

    // 2. Create SMTP Configuration (from .env if available)
    if (process.env.SMTP_HOST) {
      console.log('📧 Creating SMTP configuration...')
      
      await EmailConfigurationModel.createConfiguration(
        {
          name: 'SMTP',
          type: 'smtp',
          display_name: 'Restaurant Notifications',
          email: process.env.SMTP_FROM || process.env.SMTP_USER || 'noreply@restaurant.local',
          smtp_host: process.env.SMTP_HOST,
          smtp_port: Number(process.env.SMTP_PORT) || 587,
          smtp_secure: process.env.SMTP_SECURE === 'true',
          username: process.env.SMTP_USER,
          password: process.env.SMTP_PASSWORD,
          reply_to: process.env.SMTP_REPLY_TO || '',
          rate_limit: 100,
          rate_limit_window: 3600,
          test_mode: false
        },
        ENCRYPTION_KEY
      )
      
      console.log('✅ SMTP configuration created')
    }

    // 3. If nothing was created, create defaults
    const finalCount = await new Promise((resolve, reject) => {
      pool.query('SELECT COUNT(*) as count FROM email_configurations', (error, results) => {
        if (error) return reject(error)
        resolve(results[0].count)
      })
    })

    if (finalCount === 0) {
      console.log('⚠️ No email provider environment variables found.')
      console.log('📝 Please set up configurations through the admin dashboard:\n')
      console.log('   1. Go to Admin → Settings → Email Configuration')
      console.log('   2. Add Gmail or SMTP configuration')
      console.log('   3. Click "Test" to verify\n')
    } else {
      console.log(`\n✅ Email configurations ready! (${finalCount} configuration(s) created)`)
      console.log('💡 Activate one from the admin dashboard\n')
    }

    return finalCount

  } catch (error) {
    console.error('❌ Setup failed:', error.message)
    throw error
  }
}

// Run if executed directly
if (import.meta.url === `file://${process.argv[1]}`) {
  setupEmailConfigurations()
    .then(count => {
      console.log('✅ Setup complete!')
      process.exit(0)
    })
    .catch(error => {
      console.error('Setup failed:', error)
      process.exit(1)
    })
}

export default setupEmailConfigurations
