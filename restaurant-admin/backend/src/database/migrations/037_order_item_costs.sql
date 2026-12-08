ALTER TABLE order_items ADD COLUMN cost_price DECIMAL(12,2) NULL AFTER price;
ALTER TABLE order_items ADD COLUMN cost_captured TINYINT(1) NOT NULL DEFAULT 0 AFTER cost_price;
