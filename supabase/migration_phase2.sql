-- Riyaz App — Phase 2 Migration
-- Run this in the Supabase SQL Editor BEFORE deploying Phase 2 code.
--
-- Adds a per-day `daily_fraction` column to the `days` table so each day
-- stores its exact stake amount. This replaces the generated column on
-- `weeks` as the authoritative source, because generated-column rounding
-- causes 7 × round(pool/7) ≠ pool (e.g. 7 × 14.29 = 100.03 for ₹100).
--
-- The fix: 6 days get ROUND(pool_amount/7, 2) and the 7th absorbs the
-- remainder, so the 7 fractions always sum exactly to pool_amount.

-- 1. Add the column (nullable first for backfill)
ALTER TABLE days ADD COLUMN daily_fraction NUMERIC(10,2);

-- 2. Backfill existing rows using remainder-absorbing logic:
--    Days 1-6 (by date order) get the rounded fraction,
--    Day 7 gets pool_amount - 6 × rounded_fraction.
WITH ranked AS (
  SELECT
    d.id,
    w.pool_amount,
    ROW_NUMBER() OVER (PARTITION BY d.week_id ORDER BY d.date) AS rn
  FROM days d
  JOIN weeks w ON d.week_id = w.id
)
UPDATE days
SET daily_fraction = CASE
  WHEN ranked.rn < 7
    THEN ROUND(ranked.pool_amount / 7, 2)
  ELSE ranked.pool_amount - (6 * ROUND(ranked.pool_amount / 7, 2))
END
FROM ranked
WHERE days.id = ranked.id;

-- 3. Make it NOT NULL after backfill
ALTER TABLE days ALTER COLUMN daily_fraction SET NOT NULL;

-- Verification query — run this after the migration to confirm the invariant:
-- SELECT w.id, w.pool_amount, SUM(d.daily_fraction) AS day_sum,
--        w.pool_amount - SUM(d.daily_fraction) AS diff
-- FROM weeks w JOIN days d ON d.week_id = w.id
-- GROUP BY w.id, w.pool_amount;
-- → diff should be 0.00 for every row.
