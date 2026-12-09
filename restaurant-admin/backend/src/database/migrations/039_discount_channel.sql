-- Add channel support to discounts: separate POS and Website discounts
ALTER TABLE discounts
  ADD COLUMN channel VARCHAR(20) NULL DEFAULT 'all' AFTER active,
  ADD INDEX idx_discounts_channel (channel);

-- channel values: 'pos', 'website', 'all' (default for backward compatibility)
