-- Pending-order branch transfers (audit log).
-- Run manually. Does not alter the orders table beyond existing branch_id.

CREATE TABLE IF NOT EXISTS order_branch_transfers (
  id                VARCHAR(36)  NOT NULL PRIMARY KEY,
  order_id          VARCHAR(36)  NOT NULL,
  from_branch_id    VARCHAR(36)  NULL,
  to_branch_id      VARCHAR(36)  NOT NULL,
  transferred_by    VARCHAR(36)  NULL,
  transferred_by_name VARCHAR(120) NULL,
  note              VARCHAR(500) NULL,
  created_at        DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_obt_order (order_id),
  INDEX idx_obt_to_branch (to_branch_id),
  INDEX idx_obt_created (created_at),
  CONSTRAINT fk_obt_order
    FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
