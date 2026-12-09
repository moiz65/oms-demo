# 🏗️ System Architecture - Email Configuration Integration

## Complete System Overview

```
┌───────────────────────────────────────────────────────────────────┐
│                        ADMIN DASHBOARD                           │
│                   (React - http://localhost:5174)                 │
└───────────────────────────────────────────────────────────────────┘
                              │
                              ▼
        ┌─────────────────────────────────────────┐
        │      App.jsx                            │
        │      └─ createBrowserRouter             │
        └─────────────────────────────────────────┘
                              │
                              ▼
        ┌─────────────────────────────────────────────────────────┐
        │      Route: /settings/integrations                      │
        │      Component: IntegrationsPage.jsx                    │
        └─────────────────────────────────────────────────────────┘
                              │
                              ▼
        ┌─────────────────────────────────────────────────────────┐
        │          IntegrationsPage Content                       │
        ├─────────────────────────────────────────────────────────┤
        │                                                         │
        │  Card 1: Meta Pixel Integration (existing)             │
        │  ├─ Pixel ID input                                     │
        │  ├─ Access Token input                                 │
        │  ├─ Test Event Code input                              │
        │  └─ [Verify & Connect] button                          │
        │                                                         │
        │  ─────────────────────────────────────────────          │
        │                                                         │
        │  Card 2: Email Configuration ✨ NEW                   │
        │  ├─ Tabs:                                              │
        │  │  ├─ 📋 Configurations                               │
        │  │  │   └─ List existing configs                       │
        │  │  │       ├─ [Test] [Activate] [Delete] buttons     │
        │  │  │       └─ Status: 🟢 ACTIVE / ✅ / ❌           │
        │  │  │                                                  │
        │  │  └─ ➕ Add New                                      │
        │  │      └─ Form fields:                                │
        │  │          ├─ Configuration Name                      │
        │  │          ├─ Email Type (dropdown)                   │
        │  │          ├─ Display Name                            │
        │  │          ├─ Email Address                           │
        │  │          ├─ SMTP Fields (conditional):              │
        │  │          │   ├─ SMTP Host                           │
        │  │          │   ├─ SMTP Port                           │
        │  │          │   ├─ Username                            │
        │  │          │   ├─ Password                            │
        │  │          │   └─ Secure Connection (checkbox)        │
        │  │          ├─ Optional Fields:                        │
        │  │          │   ├─ Reply-To                            │
        │  │          │   ├─ BCC Emails                          │
        │  │          │   ├─ Rate Limit                          │
        │  │          │   └─ Rate Window                         │
        │  │          └─ [Save Configuration] button             │
        │  │                                                     │
        │  └─ Tooltip: "💡 Configure your email provider..."    │
        │                                                         │
        └─────────────────────────────────────────────────────────┘
                              │
                              │ (axios calls with Bearer token)
                              │
                              ▼
        ┌─────────────────────────────────────────────────────────┐
        │          API LAYER (Backend)                           │
        │      (Express - http://localhost:5000)                  │
        └─────────────────────────────────────────────────────────┘
                              │
                    ┌─────────┼─────────┐
                    ▼         ▼         ▼
        ┌──────────────┐  ┌──────────────┐  ┌──────────────┐
        │  GET /api/   │  │  POST /api/  │  │  DELETE      │
        │  email/      │  │  email/      │  │  /api/email/ │
        │  config...   │  │  config...   │  │  config...   │
        └──────────────┘  └──────────────┘  └──────────────┘
                    │         │         │
                    └─────────┼─────────┘
                              │
                              ▼
        ┌─────────────────────────────────────────────────────────┐
        │      Database Layer (MySQL)                            │
        ├─────────────────────────────────────────────────────────┤
        │                                                         │
        │  Table 1: email_configurations                         │
        │  ├─ id, name, type                                     │
        │  ├─ email, display_name                                │
        │  ├─ smtp_host, smtp_port, smtp_secure                 │
        │  ├─ username, password (ENCRYPTED)                     │
        │  ├─ reply_to, bcc_emails                              │
        │  ├─ rate_limit, rate_limit_window                     │
        │  ├─ is_active, created_at, updated_at                 │
        │  └─ last_tested_at, last_tested_success               │
        │                                                         │
        │  Table 2: email_activity_logs                          │
        │  ├─ id, configuration_id                               │
        │  ├─ recipient_email, subject                           │
        │  ├─ status (sent/failed)                               │
        │  ├─ error_message, retry_count                         │
        │  └─ created_at                                         │
        │                                                         │
        │  Table 3: email_rate_limits                            │
        │  ├─ id, configuration_id                               │
        │  ├─ request_count, window_start                        │
        │  └─ created_at, updated_at                             │
        │                                                         │
        └─────────────────────────────────────────────────────────┘
                              │
                              │ (Used by email service)
                              │
                              ▼
        ┌─────────────────────────────────────────────────────────┐
        │      Email Service (Nodemailer)                        │
        │      Sends actual emails using configured provider     │
        └─────────────────────────────────────────────────────────┘
                              │
                    ┌─────────┼─────────┐
                    ▼         ▼         ▼
        ┌──────────────┐  ┌──────────────┐  ┌──────────────┐
        │   SMTP       │  │   Gmail      │  │   Karoo      │
        │   (Any SMTP) │  │   (OAuth2)   │  │   SMTP       │
        └──────────────┘  └──────────────┘  └──────────────┘
                    │         │         │
                    │         │         │
                    └─────────┼─────────┘
                              │
                              ▼
        ┌─────────────────────────────────────────────────────────┐
        │      External Email Providers                          │
        │                                                         │
        │  • Gmail (smtp.gmail.com)                              │
        │  • Outlook (smtp-mail.outlook.com)                     │
        │  • Karoo Mail (smtp.karoomail.com)                     │
        │  • Custom SMTP servers                                 │
        │                                                         │
        └─────────────────────────────────────────────────────────┘
                              │
                              ▼
        ┌─────────────────────────────────────────────────────────┐
        │      📧 Email Recipient's Inbox                         │
        └─────────────────────────────────────────────────────────┘
```

---

## Data Flow: Creating New Email Configuration

```
User Action: "Save Configuration"
      │
      ▼
┌─────────────────────────────────────┐
│ handleEmailSubmit() triggered       │
│ Collects form data:                 │
│ • name, type, email                 │
│ • smtp_host, smtp_port, ...         │
│ • password (plain text)             │
└─────────────────────────────────────┘
      │
      ▼
┌─────────────────────────────────────┐
│ axios.post()                        │
│ POST /api/email/configurations      │
│ Headers: Authorization: Bearer {...}│
│ Body: { form data }                 │
└─────────────────────────────────────┘
      │
      ▼
┌─────────────────────────────────────┐
│ Backend: emailConfiguration         │
│ Controller.create()                 │
│                                     │
│ 1. Validate data                    │
│ 2. Encrypt password (AES-256-GCM)   │
│ 3. Save to DB                       │
│ 4. Return success + config object   │
└─────────────────────────────────────┘
      │
      ▼
┌─────────────────────────────────────┐
│ Database                            │
│ email_configurations table          │
│ INSERT new row                      │
│ • password stored encrypted         │
│ • is_active = false (by default)    │
└─────────────────────────────────────┘
      │
      ▼
┌─────────────────────────────────────┐
│ Response back to frontend           │
│ Success message                     │
└─────────────────────────────────────┘
      │
      ▼
┌─────────────────────────────────────┐
│ Frontend                            │
│ • Show toast: "✅ Config created!"  │
│ • Reset form                        │
│ • Refresh configuration list        │
│ • Switch to "Configurations" tab    │
└─────────────────────────────────────┘
      │
      ▼
┌─────────────────────────────────────┐
│ User sees new config in list        │
│ with options:                       │
│ • [Activate] [Test] [Delete]       │
└─────────────────────────────────────┘
```

---

## Data Flow: Testing Email Configuration

```
User Action: Click "Test" button
      │
      ▼
┌─────────────────────────────────────┐
│ Browser prompt                      │
│ "Enter email to test: "             │
│ User enters: test@example.com       │
└─────────────────────────────────────┘
      │
      ▼
┌─────────────────────────────────────┐
│ handleEmailTest() triggered         │
│ axios.post()                        │
│ POST /api/email/configurations/:id/test
│ Body: { recipientEmail }            │
│ Headers: Authorization: Bearer {...}│
└─────────────────────────────────────┘
      │
      ▼
┌─────────────────────────────────────┐
│ Backend: emailConfiguration         │
│ Controller.test()                   │
│                                     │
│ 1. Load configuration by ID         │
│ 2. Decrypt password                 │
│ 3. Create Nodemailer transport      │
│ 4. Send test email                  │
│ 5. Log attempt in activity logs     │
│ 6. Return success/error             │
└─────────────────────────────────────┘
      │
      ├─ Success Path:
      │      │
      │      ▼
      │  ┌──────────────────────────────┐
      │  │ Update last_tested_at        │
      │  │ Set last_tested_success = 1  │
      │  │ Save to DB                   │
      │  └──────────────────────────────┘
      │
      └─ Error Path:
             │
             ▼
          ┌──────────────────────────────┐
          │ Update last_tested_at        │
          │ Set last_tested_success = 0  │
          │ Store error_message          │
          │ Save to DB                   │
          └──────────────────────────────┘
      │
      ▼
┌─────────────────────────────────────┐
│ Response back to frontend           │
│ Success or error message            │
└─────────────────────────────────────┘
      │
      ▼
┌─────────────────────────────────────┐
│ Frontend                            │
│ Show toast notification:            │
│ ✅ "Test email sent! Check inbox"  │
│ ❌ "Failed: [error message]"        │
│                                     │
│ Refresh list to show test result    │
└─────────────────────────────────────┘
      │
      ▼
┌─────────────────────────────────────┐
│ User sees in config list:           │
│ "Last tested: Dec 2 10:30 ✅"      │
└─────────────────────────────────────┘
```

---

## Data Flow: Activating Email Configuration

```
User Action: Click "Activate" button
      │
      ▼
┌─────────────────────────────────────┐
│ handleEmailActivate() triggered     │
│ axios.post()                        │
│ POST /api/email/configurations/:id/activate
│ Headers: Authorization: Bearer {...}│
└─────────────────────────────────────┘
      │
      ▼
┌─────────────────────────────────────┐
│ Backend: emailConfiguration         │
│ Controller.activate()               │
│                                     │
│ 1. Load configuration by ID         │
│ 2. Set is_active = true             │
│ 3. Set all OTHER configs            │
│    is_active = false                │
│ 4. Update in DB                     │
│ 5. Return updated config            │
└─────────────────────────────────────┘
      │
      ▼
┌─────────────────────────────────────┐
│ Database updates:                   │
│                                     │
│ UPDATE email_configurations         │
│ SET is_active = 0                   │
│ WHERE is_active = 1 AND ...         │
│                                     │
│ UPDATE email_configurations         │
│ SET is_active = 1                   │
│ WHERE id = ?                        │
└─────────────────────────────────────┘
      │
      ▼
┌─────────────────────────────────────┐
│ Response back to frontend           │
│ Success + updated config object     │
└─────────────────────────────────────┘
      │
      ▼
┌─────────────────────────────────────┐
│ Frontend                            │
│ • Show toast: "✅ Activated!"      │
│ • Refresh configuration list        │
│ • Show 🟢 ACTIVE badge on config   │
│ • Remove [Activate] button          │
│ • Show [Deactivate] or disable      │
└─────────────────────────────────────┘
      │
      ▼
┌─────────────────────────────────────┐
│ User sees:                          │
│                                     │
│ 🔵 My Company Gmail     🟢 ACTIVE  │
│    SMTP • john@company.com          │
│    Last tested: Dec 2 10:30 ✅     │
│    [Test] [Delete]                  │
│                                     │
│ 🔵 Backup SMTP                      │
│    SMTP • backup@example.com        │
│    Last tested: Dec 1 09:15 ✅     │
│    [Activate] [Test] [Delete]       │
│                                     │
└─────────────────────────────────────┘
      │
      ▼
┌─────────────────────────────────────┐
│ Email Service Uses Active Config    │
│                                     │
│ Whenever an email needs to be sent  │
│ in the system, the email service    │
│ automatically uses the ACTIVE config
│ to send all transactional emails    │
└─────────────────────────────────────┘
```

---

## Security Implementation

```
Password Encryption Flow:
─────────────────────────

User enters password in form:
      │
      ▼
┌──────────────────────────────────┐
│ Password sent as plain text       │
│ ONLY over HTTPS to backend       │
│ with Bearer token auth           │
└──────────────────────────────────┘
      │
      ▼
┌──────────────────────────────────┐
│ Backend receives password         │
│ emailConfiguration.createConfig() │
└──────────────────────────────────┘
      │
      ▼
┌──────────────────────────────────┐
│ Encryption Service               │
│ encryptPassword(password)         │
│                                  │
│ Algorithm: AES-256-GCM          │
│ • Generate random IV             │
│ • Encrypt password with key      │
│ • Generate auth tag              │
│ • Return: IV + encrypted + tag   │
└──────────────────────────────────┘
      │
      ▼
┌──────────────────────────────────┐
│ Store in Database                │
│ password column: [encrypted data] │
│ (Never stores plain text)        │
└──────────────────────────────────┘
      │
      ▼
┌──────────────────────────────────┐
│ When needed to send email:        │
│                                  │
│ emailDynamic.sendEmail()          │
│ • Fetch config from DB           │
│ • Decrypt password               │
│ • Use ONLY in memory for SMTP    │
│ • Never log or display           │
└──────────────────────────────────┘
      │
      ▼
┌──────────────────────────────────┐
│ To User:                         │
│ • Config never shows password    │
│ • API never returns password     │
│ • List view shows masked input   │
└──────────────────────────────────┘
```

---

## Component Hierarchy

```
App (root)
  └─ AdminLayout (protected route)
      └─ Left Sidebar
      │   └─ Menu items
      │       └─ Settings
      │           └─ Integrations ← CURRENT PAGE
      │
      └─ Main Content
          └─ IntegrationsPage
              ├─ PageHeader
              │   ├─ Title: "Integration Settings"
              │   └─ Description: "Connect third-party services..."
              │
              ├─ Card 1: Meta Pixel Integration
              │   ├─ CardHeader
              │   ├─ CardTitle: "Meta Pixel"
              │   ├─ CardDescription
              │   └─ CardContent
              │       ├─ Form fields
              │       └─ Submit button
              │
              └─ Card 2: Email Configuration ✨ NEW
                  ├─ CardHeader
                  ├─ CardTitle: "Email Configuration"
                  ├─ CardDescription
                  └─ CardContent
                      ├─ Tabs Container
                      │   ├─ Tab 1: Configurations
                      │   │   └─ Configuration Cards (loop)
                      │   │       ├─ Config info
                      │   │       ├─ Status badge
                      │   │       └─ Action buttons
                      │   │
                      │   └─ Tab 2: Add New
                      │       └─ Email Configuration Form
                      │           ├─ Form fields
                      │           ├─ Conditional SMTP fields
                      │           ├─ Optional fields
                      │           └─ Submit buttons
                      │
                      └─ Help tip
```

---

## State Management

```
Component State (IntegrationsPage):
──────────────────────────────────

Meta Pixel States:
  • integration: { pixelId, connected, ... }
  • pixelId: string
  • accessToken: string
  • testEventCode: string
  • testEventConfirmed: boolean
  • loading: boolean (for initial load)
  • saving: boolean (for form submission)

Email Configuration States:
  • emailTab: 'list' | 'add'
  • emailConfigs: Array<{id, name, type, is_active, ...}>
  • emailLoading: boolean
  • showPassword: { [fieldName]: boolean }
  • formData: {
      name: string
      type: 'smtp' | 'gmail' | 'karoo_smtp'
      display_name: string
      email: string
      smtp_host: string
      smtp_port: number
      smtp_secure: boolean
      username: string
      password: string
      reply_to: string
      bcc_emails: string
      rate_limit: number
      rate_limit_window: number
    }

Constants:
  • API_URL: string (from env or default)
  • token: string (from Redux selector)
  • canEdit: boolean (from permission hook)
```

---

## Error Handling Strategy

```
Frontend Error Handling:
─────────────────────

Try-Catch Blocks:
  ✓ fetchEmailConfigurations()
  ✓ handleEmailSubmit()
  ✓ handleEmailActivate()
  ✓ handleEmailTest()
  ✓ handleEmailDelete()

Error Display:
  • Toast notifications (via sonner)
  • User-friendly messages
  • API error messages shown when available
  • Console logging for debugging

Loading States:
  • emailLoading flag for all API calls
  • Buttons disabled during operations
  • Loading spinner shown
  • Prevents double-submit

Validation:
  • Form required fields checked
  • Email format validation
  • Number fields validated
  • Conditional field validation


Backend Error Handling:
──────────────────────

Try-Catch blocks in:
  • Controller methods
  • Model methods
  • Service methods

Error responses:
  • 400 Bad Request (validation)
  • 401 Unauthorized (auth)
  • 403 Forbidden (permission)
  • 404 Not Found (resource)
  • 500 Internal Server Error (server)

Each includes:
  • Error message
  • Error code
  • Timestamp
  • Request ID (for debugging)
```

---

**Architecture created:** December 2024  
**Status:** ✅ Production Ready  
**All systems integrated:** ✅
