-- Bank / BIN card offers for POS (and future online claim flow)
CREATE TABLE IF NOT EXISTS card_offers (
  id              VARCHAR(36)   NOT NULL PRIMARY KEY,
  name            VARCHAR(160)  NOT NULL,
  bank_name       VARCHAR(120)  NOT NULL,
  bin_prefixes    JSON          NULL,
  type            ENUM('percentage', 'fixed') NOT NULL DEFAULT 'percentage',
  value           DECIMAL(12,2) NOT NULL DEFAULT 0,
  min_order       DECIMAL(12,2) NOT NULL DEFAULT 0,
  max_discount    DECIMAL(12,2) NULL,
  active          TINYINT(1)    NOT NULL DEFAULT 1,
  start_date      DATE          NULL,
  end_date        DATE          NULL,
  weekdays        JSON          NULL,
  branch_id       VARCHAR(36)   NULL,
  created_at      TIMESTAMP     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at      TIMESTAMP     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_card_offers_active (active),
  INDEX idx_card_offers_branch (branch_id),
  CONSTRAINT fk_card_offers_branch
    FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE SET NULL
);
