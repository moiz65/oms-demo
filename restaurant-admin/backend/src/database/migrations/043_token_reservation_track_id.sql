ALTER TABLE order_token_reservations
  ADD COLUMN track_id VARCHAR(16) NULL,
  ADD UNIQUE KEY uq_order_token_reservations_track_id (track_id);
