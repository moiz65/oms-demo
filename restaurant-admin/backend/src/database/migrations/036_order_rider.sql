ALTER TABLE orders ADD COLUMN rider_id VARCHAR(36) NULL AFTER branch_id;

ALTER TABLE orders ADD INDEX idx_orders_rider (rider_id);
