-- Email Configuration Management System
-- Supports multiple email providers (Gmail, Domain Email, etc.)

CREATE TABLE IF NOT EXISTS email_configurations (
  id            VARCHAR(36)  NOT NULL PRIMARY KEY,
  name          VARCHAR(120) NOT NULL,
  type          ENUM('gmail', 'domain', 'karoo_smtp') NOT NULL DEFAULT 'gmail',
  display_name  VARCHAR(120) NOT NULL,
  email         VARCHAR(255) NOT NULL UNIQUE,
  is_active     TINYINT(1)   NOT NULL DEFAULT 0,
  
  -- SMTP Configuration
  smtp_host     VARCHAR(255) NULL,
  smtp_port     INT          NULL,
  smtp_secure   TINYINT(1)   NOT NULL DEFAULT 1,
  
  -- Credentials (encrypted)
  encrypted_credentials JSON NULL,
  
  -- Gmail OAuth
  gmail_access_token TEXT NULL,
  gmail_refresh_token TEXT NULL,
  gmail_token_expires_at DATETIME NULL,
  
  -- Domain Email
  domain_password TEXT NULL,
  
  -- Additional settings
  reply_to      VARCHAR(255) NULL,
  bcc_emails    TEXT         NULL,
  rate_limit    INT          NOT NULL DEFAULT 100,
  rate_limit_window INT      NOT NULL DEFAULT 3600,
  
  -- Metadata
  is_primary    TINYINT(1)   NOT NULL DEFAULT 0,
  test_mode     TINYINT(1)   NOT NULL DEFAULT 0,
  last_tested_at DATETIME    NULL,
  last_tested_success TINYINT(1) NULL,
  
  created_at    DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at    DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  
  UNIQUE KEY uk_email_configurations_email (email),
  INDEX idx_email_configurations_active (is_active),
  INDEX idx_email_configurations_primary (is_primary),
  INDEX idx_email_configurations_type (type)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Email activity logs
CREATE TABLE IF NOT EXISTS email_activity_logs (
  id                  VARCHAR(36)  NOT NULL PRIMARY KEY,
  configuration_id    VARCHAR(36)  NOT NULL,
  email_to            VARCHAR(255) NOT NULL,
  email_subject       VARCHAR(255) NOT NULL,
  email_type          VARCHAR(50)  NOT NULL,
  status              ENUM('sent', 'failed', 'pending') NOT NULL DEFAULT 'pending',
  error_message       TEXT         NULL,
  retry_count         INT          NOT NULL DEFAULT 0,
  max_retries         INT          NOT NULL DEFAULT 3,
  sent_at             DATETIME     NULL,
  
  created_at          DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at          DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  
  CONSTRAINT fk_email_activity_config
    FOREIGN KEY (configuration_id) REFERENCES email_configurations(id) ON DELETE CASCADE,
  INDEX idx_email_activity_config (configuration_id),
  INDEX idx_email_activity_status (status),
  INDEX idx_email_activity_created (created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Email rate limiting
CREATE TABLE IF NOT EXISTS email_rate_limits (
  id                  VARCHAR(36)  NOT NULL PRIMARY KEY,
  configuration_id    VARCHAR(36)  NOT NULL,
  window_start        DATETIME     NOT NULL,
  email_count         INT          NOT NULL DEFAULT 0,
  
  CONSTRAINT fk_email_rate_config
    FOREIGN KEY (configuration_id) REFERENCES email_configurations(id) ON DELETE CASCADE,
  INDEX idx_email_rate_config_window (configuration_id, window_start),
  UNIQUE KEY uk_email_rate_window (configuration_id, window_start)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Default configuration preferences
INSERT INTO email_configurations (
  id, name, type, display_name, email, is_active, is_primary,
  smtp_host, smtp_port, smtp_secure
) VALUES (
  'default-config', 'Default Configuration', 'karoo_smtp', 'Restaurant Notifications', 'noreply@restaurant.local',
  0, 0, 'smtp.karoo.com', 587, 1
) ON DUPLICATE KEY UPDATE name=name;
