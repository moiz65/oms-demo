-- Add 'received' order status and a random per-order token number
-- POS walk-in orders are created directly as 'received' (no manual receive step).

ALTER TABLE orders
  MODIFY COLUMN status ENUM('pending', 'received', 'confirmed', 'preparing', 'on_the_way', 'delivered', 'rejected', 'cancelled') NOT NULL DEFAULT 'pending';

ALTER TABLE orders
  ADD COLUMN token_number VARCHAR(20) NULL COMMENT 'Random token shown on KOT and receipts' AFTER status;

ALTER TABLE orders
  ADD INDEX idx_orders_token_number (token_number);
