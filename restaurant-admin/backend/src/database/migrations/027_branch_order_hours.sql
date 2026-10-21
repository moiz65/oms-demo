-- Per-branch ordering window (Asia/Karachi). Empty = always open.
-- Overnight shifts supported (e.g. opens_at 11:00, closes_at 02:00).

ALTER TABLE branches
  ADD COLUMN opens_at VARCHAR(5) NULL AFTER hours;

ALTER TABLE branches
  ADD COLUMN closes_at VARCHAR(5) NULL AFTER opens_at;
