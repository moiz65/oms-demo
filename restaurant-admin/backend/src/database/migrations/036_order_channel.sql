-- Sales channel for POS orders: walk-in, on-call, foodpanda
ALTER TABLE orders
  ADD COLUMN channel VARCHAR(20) NULL AFTER delivery_type,
  ADD INDEX idx_orders_channel (channel);
