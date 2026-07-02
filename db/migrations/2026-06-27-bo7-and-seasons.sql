-- Bo7 support + DB-backed seasons (2026-06-27)
-- Idempotent: safe to re-run. Verify constraint names first (see plan Task 2 Step 1).

BEGIN;

-- 1. Relax the Bo5 ceiling on map scores (allow first-to-4 / Bo7) ------------
ALTER TABLE matches DROP CONSTRAINT IF EXISTS matches_team1_maps_check;
ALTER TABLE matches DROP CONSTRAINT IF EXISTS matches_team2_maps_check;
ALTER TABLE matches ADD CONSTRAINT matches_team1_maps_check CHECK (team1_maps >= 0);
ALTER TABLE matches ADD CONSTRAINT matches_team2_maps_check CHECK (team2_maps >= 0);

ALTER TABLE match_submissions DROP CONSTRAINT IF EXISTS match_submissions_team1_maps_check;
ALTER TABLE match_submissions DROP CONSTRAINT IF EXISTS match_submissions_team2_maps_check;
ALTER TABLE match_submissions ADD CONSTRAINT match_submissions_team1_maps_check CHECK (team1_maps >= 0);
ALTER TABLE match_submissions ADD CONSTRAINT match_submissions_team2_maps_check CHECK (team2_maps >= 0);

-- 1b. Relax the total-maps sum cap: Bo5 (<=5) -> Bo7 (<=7). This named
--     constraint exists in production but was not in schema.sql.
ALTER TABLE matches DROP CONSTRAINT IF EXISTS valid_bo5;
ALTER TABLE matches DROP CONSTRAINT IF EXISTS valid_bo7;
ALTER TABLE matches ADD CONSTRAINT valid_bo7 CHECK ((team1_maps + team2_maps) <= 7);

-- 2. Allow up to 7 games per series ------------------------------------------
ALTER TABLE games DROP CONSTRAINT IF EXISTS games_game_number_check;
ALTER TABLE games ADD CONSTRAINT games_game_number_check CHECK (game_number >= 1);

-- 2b. Allow more than 5 weeks per season (seasons.total_weeks can exceed 5) ---
ALTER TABLE matches DROP CONSTRAINT IF EXISTS matches_week_check;
ALTER TABLE matches ADD CONSTRAINT matches_week_check CHECK (week >= 1);
ALTER TABLE fixtures DROP CONSTRAINT IF EXISTS fixtures_week_check;
ALTER TABLE fixtures ADD CONSTRAINT fixtures_week_check CHECK (week >= 1);

-- 3. Seasons table (replaces the SEASON_CONFIG code constant) ----------------
CREATE TABLE IF NOT EXISTS seasons (
  season      INTEGER PRIMARY KEY,
  label       TEXT NOT NULL,
  start_date  TIMESTAMPTZ,
  total_weeks INTEGER NOT NULL DEFAULT 5 CHECK (total_weeks BETWEEN 1 AND 20),
  is_current  BOOLEAN NOT NULL DEFAULT FALSE,
  created_at  TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE seasons ENABLE ROW LEVEL SECURITY;

DO $$ BEGIN
  CREATE POLICY "Seasons public read"  ON seasons FOR SELECT USING (true);
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  CREATE POLICY "Seasons admin insert" ON seasons FOR INSERT WITH CHECK (true);
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  CREATE POLICY "Seasons admin update" ON seasons FOR UPDATE USING (true);
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  CREATE POLICY "Seasons admin delete" ON seasons FOR DELETE USING (true);
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- Seed from the current SEASON_CONFIG constant (no-op if already seeded)
INSERT INTO seasons (season, label, start_date, total_weeks, is_current) VALUES
  (1, 'Season 1 (Archived)', '2026-01-12T00:00:00Z', 5, FALSE),
  (2, 'Season 2 (Archived)', '2026-03-02T00:00:00Z', 5, FALSE),
  (3, 'Season 3 (Archived)', '2026-04-27T00:00:00Z', 5, FALSE),
  (4, 'Season 4',            '2026-06-22T00:00:00Z', 5, TRUE)
ON CONFLICT (season) DO NOTHING;

COMMIT;
