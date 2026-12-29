CREATE TABLE IF NOT EXISTS meals (
  id VARCHAR(64) PRIMARY KEY,
  name VARCHAR(191) NOT NULL,
  price DECIMAL(10,2) NOT NULL DEFAULT 0,
  original_price DECIMAL(10,2) NULL,
  image VARCHAR(500) NULL,
  status VARCHAR(32) NOT NULL DEFAULT 'active',
  branch_id VARCHAR(64) NULL,
  created_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS product_meals (
  product_id VARCHAR(36) NOT NULL,
  meal_id VARCHAR(64) NOT NULL,
  PRIMARY KEY (product_id, meal_id),
  CONSTRAINT fk_product_meals_product FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE,
  CONSTRAINT fk_product_meals_meal FOREIGN KEY (meal_id) REFERENCES meals(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

ALTER TABLE order_items ADD COLUMN meal_snapshot JSON NULL AFTER addons_snapshot;

ALTER TABLE products ADD COLUMN meal_mode ENUM('none', 'all', 'selected') NOT NULL DEFAULT 'none' AFTER addon_mode;

UPDATE products p
SET p.meal_mode = 'selected'
WHERE EXISTS (SELECT 1 FROM product_meals pm WHERE pm.product_id = p.id);
