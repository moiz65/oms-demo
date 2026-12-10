CREATE TABLE IF NOT EXISTS order_token_counters (
  branch_key VARCHAR(36) NOT NULL,
  business_date DATE NOT NULL,
  last_number INT UNSIGNED NOT NULL DEFAULT 0,
  PRIMARY KEY (branch_key, business_date)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS order_token_reservations (
  id VARCHAR(36) NOT NULL PRIMARY KEY,
  branch_id VARCHAR(36) NOT NULL,
  token_number VARCHAR(20) NOT NULL,
  order_id VARCHAR(36) NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;
