CREATE TABLE IF NOT EXISTS integration_settings (
  id                    VARCHAR(64)  NOT NULL PRIMARY KEY,
  provider              VARCHAR(50)  NOT NULL,
  pixel_id              VARCHAR(32)  NOT NULL,
  pixel_name            VARCHAR(255) NULL,
  access_token_encrypted TEXT        NOT NULL,
  enabled               TINYINT(1)   NOT NULL DEFAULT 1,
  verified_at           DATETIME     NOT NULL,
  updated_at            DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_integration_provider (provider)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
