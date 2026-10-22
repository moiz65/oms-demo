-- Permission to delete delivered (sales) orders.
-- Admin gets it by default; other roles only if granted in Roles & Permissions.
INSERT INTO permissions (id, module, action, perm_key, label, sort_order)
VALUES (
  'perm_sales_delete',
  'sales',
  'delete',
  'sales.delete',
  'Delete delivered sales orders',
  22
)
ON DUPLICATE KEY UPDATE
  module = VALUES(module),
  action = VALUES(action),
  label = VALUES(label),
  sort_order = VALUES(sort_order);

-- Grant to system Administrator only (do not give to manager/staff).
INSERT IGNORE INTO role_permissions (role_id, permission_id)
VALUES ('role_admin', 'perm_sales_delete');
