-- Branch ordering hours (opens_at / closes_at already exist on branches).
-- Pakistan time (Asia/Karachi). Overnight shifts are supported
-- (e.g. opens_at = '11:00', closes_at = '02:00').
--
-- Leave opens_at / closes_at NULL to always accept website orders.
-- Website browsing still works when closed; checkout is blocked.

-- Apply the same shift to every active branch
UPDATE branches
SET
  opens_at = '11:00',
  closes_at = '02:00',
  hours = '11:00 AM – 2:00 AM'
WHERE status = 'active';

-- Optional: set one branch only (uncomment and edit id / times)
-- UPDATE branches
-- SET
--   opens_at = '11:00',
--   closes_at = '02:00',
--   hours = '11:00 AM – 2:00 AM'
-- WHERE id = 'br_1788461587964_afbb4444';

-- Verify
SELECT id, name, opens_at, closes_at, hours, status
FROM branches
ORDER BY name;
