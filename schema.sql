-- Halo Divisional Championship — Supabase schema snapshot
-- Snapshot date: 2026-04-28 (during Season 3 kickoff)
--
-- This file documents the production schema as deployed in Supabase project
-- ksmjgjycdoddkilvssbk. It is NOT a fresh-install bootstrap script: the live
-- database already holds team/match/fixture data for Seasons 1, 2, and 3.
--
-- Conventions:
--   * Each season has its own `teams` rows (separate UUIDs). Cross-season
--     queries always filter by season. Standings/fixtures/leaderboards views
--     expose `season` so they can be filtered the same way.
--   * `players` JSONB column on `teams` is a flat array of gamertag strings.
--   * Captain/sub tracking lives in the separate `players` table (currently
--     lightly used).

-- ============================================================
-- Tables
-- ============================================================

CREATE TABLE teams (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name       TEXT NOT NULL,
  division   INTEGER NOT NULL CHECK (division BETWEEN 1 AND 10),
  players    JSONB NOT NULL DEFAULT '[]'::jsonb,
  season     INTEGER DEFAULT 3,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE matches (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  division        INTEGER NOT NULL CHECK (division BETWEEN 1 AND 6),
  week            INTEGER NOT NULL CHECK (week BETWEEN 1 AND 5),
  team1_id        UUID NOT NULL REFERENCES teams(id),
  team2_id        UUID NOT NULL REFERENCES teams(id),
  team1_maps      INTEGER NOT NULL CHECK (team1_maps BETWEEN 0 AND 3),
  team2_maps      INTEGER NOT NULL CHECK (team2_maps BETWEEN 0 AND 3),
  season          INTEGER DEFAULT 3,
  admin_approved  BOOLEAN DEFAULT FALSE,
  confirmed_at    TIMESTAMPTZ DEFAULT NOW(),
  created_at      TIMESTAMPTZ DEFAULT NOW(),
  -- valid_bo5 used to require team1_maps=3 OR team2_maps=3, but a Bo5
  -- with a tied game (e.g. 2-2-1) leaves no team at 3. The constraint
  -- now only bounds the total. Tied games don't increment either side.
  CONSTRAINT valid_bo5 CHECK (team1_maps + team2_maps <= 5)
);

CREATE TABLE match_submissions (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  match_key     TEXT NOT NULL,
  division      INTEGER NOT NULL,
  week          INTEGER NOT NULL,
  team1_id      UUID NOT NULL REFERENCES teams(id),
  team2_id      UUID NOT NULL REFERENCES teams(id),
  team1_maps    INTEGER NOT NULL CHECK (team1_maps BETWEEN 0 AND 3),
  team2_maps    INTEGER NOT NULL CHECK (team2_maps BETWEEN 0 AND 3),
  submitted_by  TEXT NOT NULL,
  status        TEXT DEFAULT 'pending' CHECK (status IN ('pending', 'disputed', 'resolved')),
  created_at    TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE fixtures (
  id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  season         INTEGER DEFAULT 3,
  division       INTEGER NOT NULL CHECK (division BETWEEN 1 AND 6),
  week           INTEGER NOT NULL CHECK (week BETWEEN 1 AND 5),
  team1_id       UUID NOT NULL REFERENCES teams(id),
  team2_id       UUID NOT NULL REFERENCES teams(id),
  scheduled_date DATE,
  match_id       UUID REFERENCES matches(id),
  status         TEXT DEFAULT 'scheduled' CHECK (status IN ('scheduled', 'completed', 'cancelled')),
  created_at     TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE (division, week, team1_id, team2_id, season)
);

CREATE TABLE games (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  match_id        UUID NOT NULL REFERENCES matches(id),
  game_number     INTEGER NOT NULL CHECK (game_number BETWEEN 1 AND 5),
  game_variant    TEXT,
  map             TEXT,
  team1_score     INTEGER,
  team2_score     INTEGER,
  -- winner_team_id is NULL when is_tie = true.
  winner_team_id  UUID REFERENCES teams(id),
  is_tie          BOOLEAN NOT NULL DEFAULT false,
  duration        TEXT,
  halo_game_id    TEXT,
  season          INTEGER DEFAULT 3,
  created_at      TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE (match_id, game_number)
);

CREATE TABLE player_stats (
  id                 UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  game_id            UUID NOT NULL REFERENCES games(id),
  match_id           UUID NOT NULL REFERENCES matches(id),
  team_id            UUID REFERENCES teams(id),
  player_gamertag    TEXT NOT NULL,
  kills              INTEGER DEFAULT 0,
  deaths             INTEGER DEFAULT 0,
  assists            INTEGER DEFAULT 0,
  damage             INTEGER DEFAULT 0,
  damage_taken       INTEGER DEFAULT 0,
  headshots          INTEGER DEFAULT 0,
  shots_fired        INTEGER DEFAULT 0,
  shots_landed       INTEGER DEFAULT 0,
  power_weapon_kills INTEGER DEFAULT 0,
  grenade_kills      INTEGER DEFAULT 0,
  melee_kills        INTEGER DEFAULT 0,
  max_killing_spree  INTEGER DEFAULT 0,
  objective_score    INTEGER DEFAULT 0,
  season             INTEGER DEFAULT 3,
  created_at         TIMESTAMPTZ DEFAULT NOW(),
  accuracy           NUMERIC GENERATED ALWAYS AS (
    CASE WHEN shots_fired > 0
         THEN (shots_landed::numeric / shots_fired::numeric) * 100
         ELSE 0 END
  ) STORED,
  kd_ratio           NUMERIC GENERATED ALWAYS AS (
    CASE WHEN deaths > 0
         THEN kills::numeric / deaths::numeric
         ELSE kills::numeric END
  ) STORED
);

CREATE TABLE players (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  team_id     UUID REFERENCES teams(id),
  gamertag    TEXT NOT NULL,
  is_captain  BOOLEAN DEFAULT FALSE,
  role        TEXT DEFAULT 'player' CHECK (role IN ('player', 'sub')),
  created_at  TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE (team_id, gamertag)
);

CREATE TABLE discord_links (
  discord_id    TEXT PRIMARY KEY,
  discord_name  TEXT,
  gamertag      TEXT NOT NULL,
  verified      BOOLEAN DEFAULT FALSE,
  linked_at     TIMESTAMPTZ DEFAULT NOW(),
  updated_at    TIMESTAMPTZ
);

CREATE TABLE free_agents (
  discord_id     TEXT PRIMARY KEY,
  discord_name   TEXT,
  gamertag       TEXT NOT NULL,
  role           TEXT,
  notes          TEXT,
  registered_at  TIMESTAMPTZ DEFAULT NOW(),
  updated_at     TIMESTAMPTZ
);

-- ============================================================
-- Indexes
-- ============================================================

CREATE INDEX idx_teams_division           ON teams(division);
CREATE INDEX idx_matches_division         ON matches(division);
CREATE INDEX idx_matches_teams            ON matches(team1_id, team2_id);
CREATE INDEX idx_submissions_match_key    ON match_submissions(match_key);
CREATE INDEX idx_submissions_status       ON match_submissions(status);
CREATE INDEX idx_fixtures_division_week   ON fixtures(division, week);
CREATE INDEX idx_fixtures_teams           ON fixtures(team1_id, team2_id);
CREATE INDEX idx_games_match              ON games(match_id);
CREATE INDEX idx_player_stats_game        ON player_stats(game_id);
CREATE INDEX idx_player_stats_match       ON player_stats(match_id);
CREATE INDEX idx_player_stats_gamertag    ON player_stats(player_gamertag);
CREATE INDEX idx_players_team             ON players(team_id);
CREATE INDEX idx_players_gamertag         ON players(gamertag);

-- ============================================================
-- Row Level Security
-- ============================================================

ALTER TABLE teams              ENABLE ROW LEVEL SECURITY;
ALTER TABLE matches            ENABLE ROW LEVEL SECURITY;
ALTER TABLE match_submissions  ENABLE ROW LEVEL SECURITY;
ALTER TABLE fixtures           ENABLE ROW LEVEL SECURITY;
ALTER TABLE games              ENABLE ROW LEVEL SECURITY;
ALTER TABLE player_stats       ENABLE ROW LEVEL SECURITY;
ALTER TABLE players            ENABLE ROW LEVEL SECURITY;
ALTER TABLE discord_links      ENABLE ROW LEVEL SECURITY;
ALTER TABLE free_agents        ENABLE ROW LEVEL SECURITY;

-- Public read everywhere
CREATE POLICY "Teams are viewable by everyone"        ON teams              FOR SELECT USING (true);
CREATE POLICY "Matches are viewable by everyone"      ON matches            FOR SELECT USING (true);
CREATE POLICY "Submissions are viewable by everyone"  ON match_submissions  FOR SELECT USING (true);
CREATE POLICY "Fixtures are viewable by everyone"     ON fixtures           FOR SELECT USING (true);
CREATE POLICY "Games are viewable by everyone"        ON games              FOR SELECT USING (true);
CREATE POLICY "Player stats are viewable by everyone" ON player_stats       FOR SELECT USING (true);
CREATE POLICY "Players are viewable by everyone"      ON players            FOR SELECT USING (true);
CREATE POLICY "Discord links public read"             ON discord_links      FOR SELECT USING (true);
CREATE POLICY "Free agents public read"               ON free_agents        FOR SELECT USING (true);

-- Open insert/update/delete (relies on application-level admin gating).
-- If you tighten this, gate the relevant routes server-side or move to
-- service-role-only writes.
CREATE POLICY "Anyone can submit results"      ON match_submissions FOR INSERT WITH CHECK (true);
CREATE POLICY "Anyone can update submissions"  ON match_submissions FOR UPDATE USING (true);
CREATE POLICY "Anyone can delete submissions"  ON match_submissions FOR DELETE USING (true);

CREATE POLICY "Matches insert via service role" ON matches FOR INSERT WITH CHECK (true);
CREATE POLICY "Matches update via service role" ON matches FOR UPDATE USING (true);
CREATE POLICY "Anyone can delete matches"       ON matches FOR DELETE USING (true);

CREATE POLICY "Fixtures insert" ON fixtures FOR INSERT WITH CHECK (true);
CREATE POLICY "Fixtures update" ON fixtures FOR UPDATE USING (true);
CREATE POLICY "Fixtures delete" ON fixtures FOR DELETE USING (true);

CREATE POLICY "Games insert" ON games FOR INSERT WITH CHECK (true);
CREATE POLICY "Games update" ON games FOR UPDATE USING (true);
CREATE POLICY "Games delete" ON games FOR DELETE USING (true);

CREATE POLICY "Player stats insert" ON player_stats FOR INSERT WITH CHECK (true);
CREATE POLICY "Player stats update" ON player_stats FOR UPDATE USING (true);
CREATE POLICY "Player stats delete" ON player_stats FOR DELETE USING (true);

CREATE POLICY "Players insert" ON players FOR INSERT WITH CHECK (true);
CREATE POLICY "Players update" ON players FOR UPDATE USING (true);
CREATE POLICY "Players delete" ON players FOR DELETE USING (true);

CREATE POLICY "Discord links anon insert" ON discord_links FOR INSERT WITH CHECK (true);
CREATE POLICY "Discord links anon update" ON discord_links FOR UPDATE USING (true);
CREATE POLICY "Discord links anon delete" ON discord_links FOR DELETE USING (true);

CREATE POLICY "Free agents anon insert" ON free_agents FOR INSERT WITH CHECK (true);
CREATE POLICY "Free agents anon update" ON free_agents FOR UPDATE USING (true);
CREATE POLICY "Free agents anon delete" ON free_agents FOR DELETE USING (true);

-- ============================================================
-- Views
-- ============================================================

-- Per-season standings: wins/losses/maps from confirmed matches.
-- Filter with `WHERE season = N` or `.eq('season', N)` in the client.
CREATE OR REPLACE VIEW standings AS
SELECT
  t.id,
  t.name,
  t.division,
  t.players,
  m.season,
  COALESCE(SUM(CASE
    WHEN (m.team1_id = t.id AND m.team1_maps > m.team2_maps)
      OR (m.team2_id = t.id AND m.team2_maps > m.team1_maps) THEN 1 ELSE 0 END), 0) AS wins,
  COALESCE(SUM(CASE
    WHEN (m.team1_id = t.id AND m.team1_maps < m.team2_maps)
      OR (m.team2_id = t.id AND m.team2_maps < m.team1_maps) THEN 1 ELSE 0 END), 0) AS losses,
  COALESCE(SUM(CASE
    WHEN m.team1_id = t.id THEN m.team1_maps
    WHEN m.team2_id = t.id THEN m.team2_maps
    ELSE 0 END), 0) AS maps_won,
  COALESCE(SUM(CASE
    WHEN m.team1_id = t.id THEN m.team2_maps
    WHEN m.team2_id = t.id THEN m.team1_maps
    ELSE 0 END), 0) AS maps_lost,
  COALESCE(SUM(CASE
    WHEN m.team1_id = t.id THEN m.team1_maps - m.team2_maps
    WHEN m.team2_id = t.id THEN m.team2_maps - m.team1_maps
    ELSE 0 END), 0) AS map_diff
FROM teams t
LEFT JOIN matches m ON (m.team1_id = t.id OR m.team2_id = t.id)
GROUP BY t.id, t.name, t.division, t.players, m.season
ORDER BY t.division, wins DESC, map_diff DESC;

-- Per-series player aggregates (one row per player per match).
CREATE OR REPLACE VIEW series_player_stats AS
SELECT
  match_id,
  team_id,
  player_gamertag,
  COUNT(game_id) AS maps_played,
  SUM(kills)        AS total_kills,
  SUM(deaths)       AS total_deaths,
  SUM(assists)      AS total_assists,
  SUM(damage)       AS total_damage,
  SUM(damage_taken) AS total_damage_taken,
  CASE WHEN SUM(deaths) > 0
       THEN ROUND(SUM(kills)::numeric / SUM(deaths)::numeric, 2)
       ELSE SUM(kills)::numeric END AS series_kd
FROM player_stats
GROUP BY match_id, team_id, player_gamertag;

-- Per-division leaderboards (player stats rolled up by division+season).
CREATE OR REPLACE VIEW division_leaderboards AS
SELECT
  t.division,
  ps.season,
  ps.player_gamertag,
  t.name AS team_name,
  COUNT(DISTINCT ps.game_id) AS games_played,
  SUM(ps.kills)        AS total_kills,
  SUM(ps.deaths)       AS total_deaths,
  SUM(ps.assists)      AS total_assists,
  SUM(ps.damage)       AS total_damage,
  SUM(ps.damage_taken) AS total_damage_taken,
  SUM(ps.damage) - SUM(ps.damage_taken) AS damage_diff,
  CASE WHEN SUM(ps.deaths) > 0
       THEN ROUND(SUM(ps.kills)::numeric / SUM(ps.deaths)::numeric, 2)
       ELSE SUM(ps.kills)::numeric END AS overall_kd,
  CASE WHEN SUM(ps.shots_fired) > 0
       THEN ROUND((SUM(ps.shots_landed)::numeric / SUM(ps.shots_fired)::numeric) * 100, 1)
       ELSE 0 END AS overall_accuracy,
  ROUND(SUM(ps.kills)::numeric / NULLIF(COUNT(DISTINCT ps.game_id), 0)::numeric, 1) AS avg_kills_per_game,
  ROUND(SUM(ps.damage)::numeric / NULLIF(COUNT(DISTINCT ps.game_id), 0)::numeric, 0) AS avg_damage_per_game
FROM player_stats ps
JOIN teams t ON ps.team_id = t.id
GROUP BY t.division, ps.season, ps.player_gamertag, t.name
ORDER BY t.division, overall_kd DESC;
