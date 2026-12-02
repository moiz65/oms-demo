import express from 'express'
import EmailConfigurationController from '../controllers/emailConfiguration.controller.js'

const router = express.Router()

// List all email configurations
router.get('/configurations', EmailConfigurationController.listConfigurations)

// Get specific configuration
router.get('/configurations/:id', EmailConfigurationController.getConfiguration)

// Create new configuration
router.post('/configurations', EmailConfigurationController.createConfiguration)

// Update configuration
router.put('/configurations/:id', EmailConfigurationController.updateConfiguration)

// Set as active
router.post('/configurations/:id/activate', EmailConfigurationController.setActive)

// Set as primary
router.post('/configurations/:id/set-primary', EmailConfigurationController.setPrimary)

// Delete configuration
router.delete('/configurations/:id', EmailConfigurationController.deleteConfiguration)

// Test configuration
router.post('/configurations/:id/test', EmailConfigurationController.testConfiguration)

// Get activity log
router.get('/configurations/:id/activity-log', EmailConfigurationController.getActivityLog)

// Get email status
router.get('/email-status/:logId', EmailConfigurationController.getEmailStatus)

export default router
