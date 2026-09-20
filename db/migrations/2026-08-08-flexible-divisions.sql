-- Remove the fixed division caps so seasons can have any number of divisions (2026-08-08)
-- Idempotent: safe to re-run.

BEGIN;

ALTER TABLE teams DROP CONSTRAINT IF EXISTS teams_division_check;
ALTER TABLE teams ADD CONSTRAINT teams_division_check CHECK (division >= 1);

ALTER TABLE matches DROP CONSTRAINT IF EXISTS matches_division_check;
ALTER TABLE matches ADD CONSTRAINT matches_division_check CHECK (division >= 1);

ALTER TABLE fixtures DROP CONSTRAINT IF EXISTS fixtures_division_check;
ALTER TABLE fixtures ADD CONSTRAINT fixtures_division_check CHECK (division >= 1);

COMMIT;
