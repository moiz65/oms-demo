-- Fix inconsistent stock vs status:
-- unlimited (stock < 0) or positive stock cannot be "out_of_stock"
-- stock = 0 must be "out_of_stock" (unless inactive)

UPDATE products
SET status = 'active'
WHERE status = 'out_of_stock'
  AND (stock IS NULL OR stock < 0 OR stock > 0);

UPDATE products
SET status = 'out_of_stock'
WHERE status = 'active'
  AND stock = 0;

UPDATE drinks
SET status = 'active'
WHERE status = 'out_of_stock'
  AND (stock IS NULL OR stock < 0 OR stock > 0);

UPDATE drinks
SET status = 'out_of_stock'
WHERE status = 'active'
  AND stock = 0;

-- Verify
SELECT id, name, stock, status
FROM products
WHERE status = 'out_of_stock' OR stock = 0 OR stock < 0
ORDER BY name
LIMIT 50;
