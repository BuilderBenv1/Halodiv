# HDC Phase 1 — Canonical Identity + Halo Infinite Redesign

Date: 2026-08-27
Status: Approved design, pending implementation plan

## 1. Context

The Halo Divisional Championship site is a single 2820-line client component
(`app/page.js`) holding sixteen components and six query-param views. It drops
visitors straight into a standings table.

Our closest rival, European Halo League (`europeanhalo.atlasesports.gg`, run by
Atlas Esports), leads with a dashboard, uses real routes, and runs a persistent
left nav across roughly thirteen destinations. Their site is measurably better
organised than ours.

A parallel roadmap conversation with the admin group added four more wants:
detailed objective-time stats sourced from a year of Smokey 8s games, a
tournament section with snake drafts and automatic double-elimination brackets,
and an EHL-style CSR derived from divisional placements across seasons.

Auditing the schema against those wants surfaced a blocker. **There is no
canonical player and no canonical team**, so any statistic computed across
seasons is really a string match on a mutable display name:

- `players` is `UNIQUE (team_id, gamertag)` — the same human on a different team
  next season is an unrelated row with a new UUID.
- `player_stats.player_gamertag` is free text with no foreign key.
- `teams` carries a `season` column, so a team name in S3 and S4 are unrelated
  rows.
- `teams.players` is a JSONB roster blob duplicating the `players` table.
- The `division_leaderboards` and `series_player_stats` **views** group on
  `player_gamertag` and `teams.name`, so the string keying is baked into the
  data layer every leaderboard reads from.

A gamertag change silently splits a player's history in two, and nothing
surfaces the split. Left alone, this compounds: CSR and a year of imported
Smokey 8s stats would both be built on it.

So phase 1 does the identity migration first, then the redesign on top. Doing
it in this order means the new server data layer is written once against the
correct shape rather than twice.

### What we take from EHL

- **Dashboard-first landing.** They open on an overview with live counters,
  countdowns, an activity feed and a ladder preview. We open on a table.
- **Persistent nav rail** instead of a horizontal tab strip.
- **Real routes** (`/schedule`, `/teams`, `/free-agents`) instead of `?view=`.
- **Wide shell.** They run up to 2080px; we run 1152px.
- **Text-scale control** (their S/M/L header toggle) — a real accessibility win
  for a data-dense site, and cheap to build.
- **Section eyebrow labels** as a wayfinding device, in our own vocabulary.

### What we deliberately do not take

- **Their palette.** EHL is monochrome `#00bfff` with heavy glow, set in Geist.
  Clean, but it reads as generic dashboard SaaS, and copying it would make HDC
  look derivative. We theme around Halo Infinite instead.
- **Their feature set.** Scrim tracker, map vote and service record all depend
  on player accounts. Out of scope here — see Non-goals.

## 2. Goals

1. Establish canonical player and team identity, and backfill every existing
   row onto it without changing any number the site currently displays.
2. Replace the query-param single page with real App Router routes rendered as
   server components — no loading spinner, indexable pages.
3. Add an Overview landing page built entirely from data we already store.
4. Re-theme the site around Halo Infinite's UI language.
5. Publish two new read-only views over existing tables: free agents, schedule.
6. Break `app/page.js` into focused files.

## 3. Non-goals

- **Player accounts / sign-in.** Deferred: Supabase Auth, gamertag
  verification, roster claims, and a rewrite of the currently public-read RLS
  policies. The Overview design reserves slots for signed-in panels so they
  drop in later without a relayout. Note that the identity work here is a
  prerequisite for auth but is not itself auth — `player_profiles` rows are
  admin-managed records, not user accounts.
- **Player pages, CSR, tournaments, Smokey 8s ingestion.** Phases 2–4 below.
  This spec only guarantees the identity model can carry them.
- **Admin panel redesign.** Admin is re-themed with the shared primitives and
  moved to `/admin`, but its internals (stats upload, Leaf scraping, match
  editing) are migrated as-is. One new admin tool is in scope — profile merge,
  §5.6 — because the backfill is not correct without it.
- **Retiring `teams.players` JSONB.** It is load-bearing today (§5.7). It stays,
  and dropping it is follow-up work.
- **TypeScript migration.** The codebase is JavaScript; it stays JavaScript.

### Roadmap context

Phase 1 is this spec. Later phases each get their own spec; they are listed
only so the identity model is designed to carry them.

- **Phase 2 — player pages + CSR.** Service records and a rating derived from
  divisional placement across seasons. Needs `player_profiles` and
  `franchises`; needs no auth.
- **Phase 3 — stats depth.** Objective-time columns, wider leaderboards, and
  ingestion of the external Smokey 8s dataset. Ingestion keys on
  `gamertag_aliases`.
- **Phase 4 — tournaments.** Double-elimination brackets first, then a live
  snake-draft board. The draft is admin-driven over Supabase Realtime — admins
  enter picks called in Discord voice — so it needs no auth either.

## 4. Visual system

### 4.1 Palette

Defined as Tailwind theme tokens in `tailwind.config.js`.

| Token | Hex | Use |
|---|---|---|
| `void` | `#0A0E12` | Page background — cooler than today's `#0a0a0f` |
| `panel` | `#111820` | Card and panel fill |
| `panel-raised` | `#18212C` | Nested panels, table header rows |
| `edge` | `#1C2733` | Default 1px borders |
| `scan` | `#3DD6F5` | Primary accent — Infinite HUD cyan |
| `scan-dim` | `#1B7F96` | Inactive accent, rules, chart gridlines |
| `spartan` | `#F5A524` | Secondary accent — live badges, countdowns, hero numerals |
| `mjolnir` | `#6B8F4E` | Wins, positive deltas, confirmed states |
| `banished` | `#D6453D` | Losses, pending states, destructive actions |
| `text` | `#E6EDF3` | Body text |
| `text-dim` | `#8B9AAB` | Secondary text, labels |

The amber `spartan` token is the deliberate differentiator: EHL has no warm
colour anywhere on the site. It is an accent only — never a fill for large
areas. Budget: at most three amber elements visible in one viewport.

Existing `divisionInfo` colours in `lib/constants.js` (gold/silver/bronze/etc.)
are HDC identity and stay unchanged.

Contrast: every foreground/background pairing above must clear WCAG AA (4.5:1
for body, 3:1 for large text and UI boundaries). `text-dim` on `panel` is the
tightest pairing and must be measured, not assumed.

### 4.2 Typography

Loaded via `next/font/google` in `app/layout.js`, exposed as CSS variables.

- **Chakra Petch** — headings, nav, eyebrow labels, stat-tile numerals.
  Uppercase with `0.12em` tracking for eyebrows. Angular and squarish; the
  closest Google Fonts match to Halo's tech grotesque.
- **Inter** — body copy, form labels, prose.
- **JetBrains Mono** — all table numerics, scores, timers. Tabular figures so
  standings columns align.

Each gets a real fallback stack.

### 4.3 Chamfered panels

The signature Halo Infinite form. A 45° cut on the top-left and bottom-right
corners of every panel, replacing today's `rounded-xl`.

Implemented as a `.panel` utility in `globals.css`:

- Outer element: `clip-path: polygon(var(--chamfer) 0, 100% 0, 100% calc(100% - var(--chamfer)), calc(100% - var(--chamfer)) 100%, 0 100%, 0 var(--chamfer))`, filled with the border colour, `padding: 1px`.
- Inner element: identical clip-path, filled with the panel colour.

This produces a true chamfered border, which a plain `clip-path` on a bordered
box cannot. `--chamfer` defaults to `12px`, `8px` on small panels.

Two constraints, both of which must be respected:

- `clip-path` clips descendants. Focus rings on elements sitting in a chamfered
  corner will be visually cut. Keep interactive elements out of the corner
  inset, or apply the chamfer to a presentational sibling.
- Do not chamfer a container that needs `overflow: visible` for a custom
  popover. Native `<select>` dropdowns are unaffected — they render in the
  browser layer.

### 4.4 Other form language

- **Hex-grid background** at ~4% opacity on the page, replacing the diamond SVG
  currently inlined in the header. Single inline data-URI SVG.
- **Rule with cap**: section dividers are a 1px `edge` line with a 2px,
  32px-wide `scan` segment at the left end.
- **Glow**: `drop-shadow(0 0 12px rgb(61 214 245 / 0.25))` on active nav items
  and live badges only. Restraint matters — EHL over-glows and it muddies.
- **Motion**: 150ms ease-out on hover and active transitions, all wrapped in
  `@media (prefers-reduced-motion: reduce)` guards.

### 4.5 Text scale

`--hdc-text-scale` on `:root`, consumed as
`html { font-size: calc(100% * var(--hdc-text-scale)) }`. S = `0.9`, M = `1`,
L = `1.1`. A client component in the header sets it and persists to
`localStorage`; a small inline script in `<head>` applies the stored value
before first paint to avoid a flash. All reads and writes wrapped in
`try/catch` — private windows and blocked site data must render at M, not
break.

### 4.6 Shell

`max-w-[1600px]`. Persistent left nav rail at 240px on `lg` and up; below that
it collapses to a drawer opened from a header button, and the primary
destinations also appear in a bottom bar on mobile.

## 5. Identity model

Delivered as one migration, `db/migrations/2026-08-27-canonical-identity.sql`,
idempotent in the style of the existing migrations.

### 5.1 New tables

**`player_profiles`** — one row per human.

| Column | Type | Notes |
|---|---|---|
| `id` | UUID PK | |
| `display_gamertag` | TEXT NOT NULL | Current preferred spelling |
| `discord_id` | TEXT UNIQUE NULL | Links to `discord_links` when known |
| `created_at` | TIMESTAMPTZ | |

**`gamertag_aliases`** — every spelling ever observed, mapped to a profile.
This is the join key the whole system hangs on.

| Column | Type | Notes |
|---|---|---|
| `gamertag_key` | TEXT PK | Normalised, see §5.2 |
| `gamertag` | TEXT NOT NULL | Display form as first observed |
| `profile_id` | UUID NOT NULL → `player_profiles(id)` ON DELETE CASCADE | |
| `first_seen` / `last_seen` | TIMESTAMPTZ | |

**`franchises`** — one row per team identity across seasons.

| Column | Type | Notes |
|---|---|---|
| `id` | UUID PK | |
| `name` | TEXT NOT NULL | |
| `slug` | TEXT UNIQUE NOT NULL | Stable URL key for `/teams/[slug]` |

Slugs are generated from the name: lowercase, non-alphanumerics collapsed to
single hyphens, trimmed. On collision, append `-2`, `-3`, and so on. Once
issued a slug never changes, even if the franchise is renamed — that is the
point of having it.
| `created_at` | TIMESTAMPTZ | |

All three get public-read RLS policies matching the existing pattern, plus
admin write.

### 5.2 Normalisation

An `IMMUTABLE` SQL function:

```
gt_key(t text) -> lower(regexp_replace(btrim(t), '\s+', ' ', 'g'))
```

Case-folds and collapses whitespace runs. It deliberately does **not** strip
punctuation, underscores or digits — those distinguish genuinely different
gamertags, and merging them would be a silent data-loss bug of exactly the kind
this migration exists to prevent. Being immutable, it can be used in a
functional index.

### 5.3 Columns added

- `teams.franchise_id UUID REFERENCES franchises(id)`
- `players.profile_id UUID REFERENCES player_profiles(id)`
- `player_stats.profile_id UUID REFERENCES player_profiles(id)`, indexed.
  `player_gamertag` is **retained** as the raw imported value, for audit and
  for re-running attribution after a merge.

### 5.4 Backfill

Conservative by design: one profile per distinct normalised gamertag, with no
fuzzy matching. Two spellings of the same person stay separate until an admin
merges them (§5.6). Guessing here would be unfixable; leaving it to a human is
merely tedious.

1. Collect distinct `gt_key()` across `players.gamertag`,
   `player_stats.player_gamertag`, `discord_links.gamertag`,
   `free_agents.gamertag`, and `unnest(signups.gamertags)`.
2. Insert one `player_profiles` row per distinct key, `display_gamertag` set to
   the most recently seen spelling.
3. Insert the matching `gamertag_aliases` row for each.
4. Set `player_profiles.discord_id` where a `discord_links` row matches.
5. Backfill `players.profile_id` and `player_stats.profile_id` via alias
   lookup.
6. Insert `franchises` from distinct `gt_key(teams.name)`, then set
   `teams.franchise_id`.
7. **Assert**, in the same transaction: zero NULL `profile_id` in `players` and
   `player_stats`, zero NULL `franchise_id` in `teams`, and zero orphaned
   aliases. Raise and roll back on any failure.

### 5.5 View rework

- `division_leaderboards` — group on `ps.profile_id` and `t.franchise_id`
  instead of `ps.player_gamertag` and `t.name`; join out to
  `display_gamertag` and `franchises.name` for display. Expose `profile_id`
  so phase 2 can link rows to player pages.
- `series_player_stats` — same change.
- `standings` — add a `franchise_id` passthrough.

Because the backfill is strictly 1:1, **these views must return identical rows
before and after the migration**. That is the primary regression test (§13).

### 5.6 Admin profile merge

Required, not optional — without it the alias table can never be corrected, and
a conservative backfill guarantees there will be duplicates to correct.

A `/admin` tool that takes a source and target profile and, in one transaction:
repoints `gamertag_aliases`, `players.profile_id` and `player_stats.profile_id`
from source to target; folds `discord_id` across if the target lacks one;
deletes the source profile. Merges are logged to a `profile_merges` audit table
so a wrong merge can be traced, though not automatically undone.

### 5.7 Leaf importer

`app/api/leaf/route.js` currently attributes imported CSV rows to teams by
lowercasing gamertags against the `teams.players` JSONB roster (line ~374).
Swap that to a `gamertag_aliases` lookup. An unrecognised gamertag must
**auto-create a profile and alias and flag it in an admin review queue** —
never be silently dropped or guessed onto an existing profile.

`teams.players` JSONB stays for now: `PlayerManager.js` maintains it across all
seasons and other code reads it. It is a third source of roster truth and must
be kept in sync until a follow-up removes it.

## 6. Information architecture

| Route | Rendering | Source |
|---|---|---|
| `/` | Server | **New** — Overview |
| `/standings` | Server shell, client division tabs | `StandingsView` |
| `/teams/[slug]` | Server | `TeamView` (was a `selectedTeam` state branch) |
| `/fixtures` | Server shell, client detail expander | `FixturesView` |
| `/leaderboards` | Server shell, client division tabs | `LeaderboardsView` |
| `/free-agents` | Server | **New** |
| `/schedule` | Server | **New** |
| `/submit` | Client | `SubmitResultForm` |
| `/get-involved` | Client | `GetInvolvedView` + `SignupForm` |
| `/admin` | Client | `AdminPanel` and children, plus the merge tool |

Team pages key on `franchises.slug`, so a team's URL survives a rename and a
season rollover. Season and division stay query params (`?season=4`,
`?division=1`) so any view is shareable at a given season. Season is read in
the root layout and passed down; the header season `<select>` pushes a new
query string.

Legacy links: add redirects in `next.config.js` mapping the six old `?view=`
values to their new routes, so existing Discord links keep working.

## 7. Data layer

New `lib/queries.js` holds one exported async function per read, each taking
explicit arguments and returning plain data:

```
getSeasons()
getTeams(season)
getStandings(season)
getMatches(season)
getFixtures(season, division)
getLeaderboards(season, division)
getFreeAgents(season)
getFranchiseBySlug(slug)
getRosterStats(franchiseId, season)
getPendingSubmissionCount(season)
```

These run in server components using the existing anon-key client from
`lib/supabase.js`. Every table already carries a public-read RLS policy, so the
anon key is correct server-side and no service-role key is introduced. The new
identity tables get matching policies.

Caching: `export const revalidate = 60` per route. Admin writes still go direct
to Supabase from the client, so every admin mutation calls `router.refresh()`
to pull fresh server data — replacing today's `refreshData()`.

The client-side writes (`SubmitResultForm` → `match_submissions`, `SignupForm`
→ `signups`, and all of admin) keep their current Supabase calls unchanged.

## 8. Overview page

Server-rendered, composed top to bottom. Every block reads from data we already
store — no new tables.

1. **Hero.** HDC wordmark, season label, one-line mission statement, countdown
   to the next scheduled fixture, primary CTA to `/get-involved`, and a Twitch
   link.
2. **`SCAN` — stat tiles.** Teams, players, divisions, matches played, weeks
   remaining. Four-up on desktop, two-up on mobile.
3. **`FEED` — recent results.** Last eight completed matches with scores and map
   counts, each linking to `/teams/[slug]`. Empty state mirrors EHL's: an
   invitation, not a blank panel.
4. **`LADDER` — standings preview.** Top five of the selected division with a
   division switcher, linking to `/standings`.
5. **`SCHEDULE` — upcoming fixtures.** Next five by date with relative
   countdowns, linking to `/schedule`.
6. **`RESERVE` — free agents.** Count plus the three most recent signups,
   linking to `/free-agents`.
7. **Partners strip.** The four existing sponsors, restyled. This is also where
   a partner badge would sit, mirroring EHL's HCS Grassroots Partner placement.

Phase 2 reserves two slots: a signed-out identity panel beside the hero, and a
"my team" panel above `FEED`.

## 9. New views

**`/free-agents`** — reads the existing `free_agents` table plus `signups` rows
with `status = 'new'`. Shows gamertag, preferred role or group size, and signup
date, filterable by season. Read-only; recruitment happens on Discord.

**`/schedule`** — upcoming and past fixtures for the season, grouped by week,
with dates, division, and a countdown on the next one. Includes the Twitch
link. This is our answer to EHL's `THEATRE` block.

## 10. File structure

```
app/
  layout.js                    fonts, tokens, AppShell, season fetch
  globals.css                  tokens, .panel chamfer, hex bg, scale var
  page.js                      Overview (thin, server)
  standings/page.js
  teams/[slug]/page.js
  fixtures/page.js
  leaderboards/page.js
  free-agents/page.js
  schedule/page.js
  submit/page.js
  get-involved/page.js
  admin/page.js
  components/
    shell/AppShell.js
    shell/NavRail.js
    shell/SeasonSelect.js      client
    shell/TextScale.js         client
    ui/Panel.js                chamfered wrapper
    ui/StatTile.js
    ui/SectionLabel.js         eyebrow + capped rule
    ui/Countdown.js            client
    ui/Badge.js
    ui/DivisionTabs.js         client
    ui/EmptyState.js
    views/...                  the extracted view components
    admin/...                  existing, plus ProfileMerge.js
lib/
  queries.js                   new
  supabase.js                  unchanged
  constants.js                 unchanged
db/migrations/
  2026-08-27-canonical-identity.sql
```

`app/page.js` goes from 2820 lines to roughly 60.

## 11. Migration sequence

Ordered so the site stays deployable at every step.

1. **Identity migration + backfill**, run against a Supabase branch or restored
   copy first. Verify the view-equivalence check (§13) before it touches
   production. No application code changes yet.
2. **Admin profile merge tool** and the Leaf importer alias lookup. Identity is
   not finished without these.
3. Design tokens, fonts, `globals.css`, `.panel` chamfer. Nothing wired up yet.
4. `lib/queries.js` with the read functions, written against the new shape.
5. `AppShell`, `NavRail`, `SeasonSelect`, `TextScale`, and the `ui/` primitives.
6. Extract each existing view from `page.js` into `components/views/`
   **unchanged** — pure moves, no behaviour edits, verified one at a time.
7. Create the routes, each rendering its extracted view from server data.
8. Re-theme the extracted views with the new primitives, one route at a time.
9. Build the Overview page.
10. Build `/free-agents` and `/schedule`.
11. Legacy `?view=` redirects in `next.config.js`.

Steps 1 and 6 are the risky ones and are deliberately isolated. Step 1 is
irreversible against production data; step 6 moves code without changing it,
because doing both at once is how this kind of migration goes wrong.

## 12. Issue surfaced during design

`NEXT_PUBLIC_ADMIN_PASSWORD` is a `NEXT_PUBLIC_` variable, which means the admin
password ships in the client bundle and is readable by anyone who opens
devtools. The admin gate is effectively decorative today.

This matters more now than it did: step 2 adds a destructive admin tool. A
mis-merge is traceable via `profile_merges` but not automatically reversible,
and the gate protecting it is not a real gate.

Out of scope for this spec, but the App Router rebuild makes the fix cheap — a
server-checked route handler setting an httpOnly cookie, with the password held
as a server-only env var. **Recommend doing it as part of step 2** rather than
deferring, given what step 2 exposes.

## 13. Verification

**Identity (blocking — must pass before production migration):**

- Backfill assertions in §5.4.7 pass inside the transaction.
- `division_leaderboards` and `series_player_stats` return **byte-identical
  result sets** before and after the migration. The backfill is 1:1, so any
  difference is a bug.
- `standings` row counts and values unchanged.
- Merge tool: merging two profiles sums their stats correctly, leaves no
  orphaned aliases or stats rows, and writes a `profile_merges` row.
- Leaf importer: a CSV containing an unknown gamertag creates a profile and a
  review-queue entry, and attributes no stats to the wrong team.

**Application:**

- `npm run build` clean at every migration step.
- Each of the ten routes renders with real season-4 data, and with an empty
  season (no fixtures, no results) — empty states must not crash.
- Standings, fixtures, leaderboards and team pages show the same numbers before
  and after the rebuild. Spot-check three teams against production.
- Result submission, season signup, and one admin mutation each still write
  correctly, with `router.refresh()` reflecting the change.
- Legacy `?view=` URLs redirect correctly; team URLs resolve by slug.
- Layout holds at 360px, 768px, 1280px and 1920px with no horizontal body
  scroll; wide tables scroll inside their own container.
- Text scale S/M/L applies without reflow breakage and survives reload.
- Contrast audit of the token pairings in §4.1.
- `prefers-reduced-motion` honoured.
