# Dynamic Email Configuration System

## Overview

Restaurant OMS ab **fully dynamic email configuration** support karta hai. Ab aap admin dashboard se directly:

✅ Gmail configure kar sakte ho  
✅ Domain email setup kar sakte ho  
✅ Multiple providers switch kar sakte ho  
✅ Email activity track kar sakte ho  
✅ Rate limiting set kar sakte ho  
✅ Test emails send kar sakte ho  

---

## Architecture

```
Admin Dashboard
     ↓
Email Configuration API
     ↓
Email Configuration Model (Database)
     ↓
Dynamic Email Service (Automatic selection)
     ↓
Active Email Provider (Gmail/Domain/Karoo SMTP)
     ↓
Customer/Order Email
```

---

## Database Tables

### 1. `email_configurations`
Email provider configurations ko store karta hai:

```sql
- id: Unique identifier
- name: Configuration name
- type: gmail | domain | karoo_smtp
- display_name: Sender display name
- email: Sender email address
- is_active: Currently in use?
- is_primary: Fallback configuration?
- smtp_host, smtp_port, smtp_secure: SMTP details
- encrypted_credentials: Username/password (encrypted)
- gmail_access_token, gmail_refresh_token: OAuth tokens
- rate_limit: Max emails per window
- rate_limit_window: Time window in seconds
- last_tested_at, last_tested_success: Testing info
```

### 2. `email_activity_logs`
Sent/failed emails ka log:

```sql
- id: Log identifier
- configuration_id: Which provider used
- email_to: Recipient email
- email_subject: Email subject
- email_type: order_status | abandoned_cart | etc
- status: sent | failed | pending
- error_message: Failure reason (if any)
- retry_count: Retry attempts
- sent_at: Timestamp when sent
```

### 3. `email_rate_limits`
Rate limiting tracking:

```sql
- configuration_id: Which provider
- window_start: Time window start
- email_count: Emails sent in this window
```

---

## Setup Instructions

### 1. Database Migration
Migration file run karo:

```bash
cd restaurant-admin/backend

# SQL file: src/database/migrations/035_email_configurations.sql
mysql -u root -p Resturant_Ordering_Management < src/database/migrations/035_email_configurations.sql
```

### 2. Environment Configuration

`.env` file mein add karo:

```env
# Email Encryption Key (change this!)
EMAIL_ENCRYPTION_KEY=your-32-character-secret-key-here

# Gmail OAuth (agar Gmail use karega)
GMAIL_CLIENT_ID=your-client-id.apps.googleusercontent.com
GMAIL_CLIENT_SECRET=your-client-secret

# Fallback SMTP (optional)
SMTP_HOST=smtp.karoo.com
SMTP_PORT=587
SMTP_SECURE=true
SMTP_USER=your-username
SMTP_PASSWORD=your-password
SMTP_FROM=noreply@restaurant.local
```

### 3. Initialize Email Service

Main app.js mein:

```javascript
import { initializeEmailService } from './services/emailDynamic.service.js'

// Initialize after DB connection
const encryptionKey = process.env.EMAIL_ENCRYPTION_KEY
initializeEmailService(encryptionKey)
```

---

## API Endpoints

### List All Configurations

```bash
GET /api/email/configurations

Response:
{
  "success": true,
  "data": [
    {
      "id": "config-1",
      "name": "Gmail Account",
      "type": "gmail",
      "display_name": "Restaurant Orders",
      "email": "orders@gmail.com",
      "is_active": true,
      "is_primary": false,
      "created_at": "2024-01-01T10:00:00Z"
    }
  ]
}
```

### Create Gmail Configuration

```bash
POST /api/email/configurations

{
  "name": "Company Gmail",
  "type": "gmail",
  "display_name": "Restaurant Notifications",
  "email": "notifications@gmail.com",
  "gmail_access_token": "ya29.a0AfH6SMBx...",
  "gmail_refresh_token": "1//0gw...",
  "reply_to": "support@restaurant.com",
  "bcc_emails": "admin@restaurant.com",
  "rate_limit": 100,
  "rate_limit_window": 3600
}
```

### Create Domain Email Configuration

```bash
POST /api/email/configurations

{
  "name": "Company Domain Email",
  "type": "domain",
  "display_name": "Restaurant Notifications",
  "email": "noreply@restaurant.com",
  "smtp_host": "mail.restaurant.com",
  "smtp_port": 587,
  "smtp_secure": true,
  "username": "noreply@restaurant.com",
  "password": "your-encrypted-password",
  "rate_limit": 100,
  "rate_limit_window": 3600
}
```

### Create Karoo SMTP Configuration

```bash
POST /api/email/configurations

{
  "name": "Karoo SMTP",
  "type": "karoo_smtp",
  "display_name": "Restaurant Notifications",
  "email": "noreply@restaurant.local",
  "smtp_host": "smtp.karoo.com",
  "smtp_port": 587,
  "smtp_secure": true,
  "username": "your-karoo-username",
  "password": "your-karoo-password",
  "rate_limit": 100,
  "rate_limit_window": 3600
}
```

### Activate Configuration

```bash
POST /api/email/configurations/:id/activate

Response:
{
  "success": true,
  "message": "Email configuration activated successfully"
}
```

### Set Primary Configuration

```bash
POST /api/email/configurations/:id/set-primary

Response:
{
  "success": true,
  "message": "Email configuration set as primary successfully"
}
```

### Test Configuration

```bash
POST /api/email/configurations/:id/test

{
  "recipientEmail": "test@example.com"
}

Response:
{
  "success": true,
  "message": "Test email sent successfully",
  "data": {
    "messageId": "1234567890@gmail.com",
    "configId": "config-1"
  }
}
```

### Get Email Activity Log

```bash
GET /api/email/configurations/:id/activity-log?limit=50&offset=0

Response:
{
  "success": true,
  "data": [
    {
      "id": "log-1",
      "configuration_id": "config-1",
      "email_to": "customer@example.com",
      "email_subject": "Order Confirmed",
      "email_type": "order_status",
      "status": "sent",
      "sent_at": "2024-01-01T10:30:00Z"
    }
  ]
}
```

---

## Code Integration

### Method 1: Using EmailUtil (Recommended)

Yeh sabsay easy aur clean way hai:

```javascript
import EmailUtil from '../utils/emailUtil.js'

// Send simple email
await EmailUtil.send({
  to: 'customer@example.com',
  subject: 'Order Confirmed',
  html: '<h1>Your order is confirmed!</h1>',
  emailType: 'order_status'
})

// Send bulk emails
await EmailUtil.sendBulk(
  ['customer1@example.com', 'customer2@example.com'],
  'Weekly Newsletter',
  '<h1>This week\'s specials</h1>'
)

// Check if configured
const isConfigured = await EmailUtil.isConfigured()
if (isConfigured) {
  // Send email
}

// Get current configuration
const config = await EmailUtil.getActiveConfiguration()
```

### Method 2: Using Email Service Directly

Advanced use cases ke liye:

```javascript
import { getEmailService } from '../services/emailDynamic.service.js'

const emailService = getEmailService()

// Send with specific configuration
await emailService.sendEmail({
  to: 'customer@example.com',
  subject: 'Order Update',
  html: generateHTML(),
  emailType: 'order_status'
}, configId) // Optional: use specific config

// Test configuration
await emailService.testEmailConfiguration(configId, 'test@example.com')

// Get email history
const history = await emailService.getEmailHistory(configId, 50, 0)
```

### Method 3: Using Model Directly

Database level operations:

```javascript
import EmailConfigurationModel from '../models/emailConfiguration.model.js'

const encryptionKey = process.env.EMAIL_ENCRYPTION_KEY

// Get configuration
const config = await EmailConfigurationModel.getConfigurationById(id, encryptionKey)

// Log activity
const log = await EmailConfigurationModel.logEmailActivity(
  configId,
  'customer@example.com',
  'Order Confirmed',
  'order_status',
  'sent'
)

// Check rate limit
const { isLimited, totalSent, limit } = await EmailConfigurationModel.checkRateLimit(configId, encryptionKey)
```

---

## Migration from Static SMTP

Existing code ko update karne ke steps:

### Step 1: Replace Transporter

```javascript
// OLD
const transporter = nodemailer.createTransport(config.smtp)
await transporter.sendMail({ to, subject, html })

// NEW
import EmailUtil from '../utils/emailUtil.js'
await EmailUtil.send({ to, subject, html, emailType: 'order_status' })
```

### Step 2: Update Error Handling

```javascript
// OLD
try {
  await transporter.sendMail({ to, subject, html })
  console.log('Email sent')
} catch (error) {
  console.error('Failed to send email:', error)
}

// NEW
const result = await EmailUtil.send({ to, subject, html })
if (result.success) {
  console.log('Email sent:', result.messageId)
} else {
  console.error('Failed to send email:', result.error)
}
```

### Step 3: Backward Compatibility

Prana code ab bhi kaam karega agar env variables set hain. Dynamic config priority zyada hai.

---

## Admin Dashboard UI (Frontend)

Admin panel ke liye endpoints available hain:

1. **Email Settings Page** - Configuration manage karo
   - List all configurations
   - Create/Edit/Delete configurations
   - Set active/primary configuration
   - Test configurations
   - View activity logs

2. **Email Activity Dashboard** - Sent emails monitor karo
   - Real-time email status
   - Failure tracking
   - Rate limit info
   - Retry logs

---

## Troubleshooting

### "No email configuration found"

**Solution**: 
1. Database migration run karo: `035_email_configurations.sql`
2. Admin dashboard se configuration create karo
3. Configuration ko activate karo

### "Email rate limit exceeded"

**Solution**:
1. Rate limit check karo: `GET /api/email/configurations/:id/activity-log`
2. Rate limit increase karo: `PUT /api/email/configurations/:id`
3. Wait for rate limit window to pass

### "Failed to decrypt credentials"

**Solution**:
1. `EMAIL_ENCRYPTION_KEY` check karo in .env
2. Key change karo to regenerate credentials
3. Configuration recreate karo

### "Gmail auth failed"

**Solution**:
1. Gmail OAuth tokens verify karo
2. Refresh token use karo agar expire ho gaya
3. Test endpoint use karo: `POST /api/email/configurations/:id/test`

---

## Security Best Practices

✅ **DO:**
- Encryption key ko change karo production mein
- Credentials ko .env se load karo
- Rate limiting enable karo
- Activity logs monitor karo
- Test emails send karo before production

❌ **DON'T:**
- Credentials ko code mein hardcode mat karo
- Encryption key ko git mein commit mat karo
- Multiple users ko same configuration access mat do
- Rate limiting ko disable mat karo

---

## Support

Questions? Issues? Refer to:
- EMAIL_MIGRATION_GUIDE.js - Migration steps
- EXAMPLE_orderNotification_integration.js - Integration example
- emailUtil.js - Helper functions
- emailDynamic.service.js - Main service
