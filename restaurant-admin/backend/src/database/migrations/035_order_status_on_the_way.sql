ALTER TABLE orders MODIFY COLUMN status ENUM('pending', 'received', 'confirmed', 'preparing', 'on_the_way', 'delivered', 'rejected', 'cancelled') NOT NULL DEFAULT 'pending';
