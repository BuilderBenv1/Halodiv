// Server-side reads. One function per read, explicit arguments, plain data
// out. Every table has a public-read RLS policy, so the anon key is correct
// here and no service-role key is involved.

import { createClient } from '@supabase/supabase-js'
import { cache } from 'react'
import { resolveCurrentSeason, SEASON_CONFIG } from './constants'
import { slugify } from './slug'

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://placeholder.supabase.co'
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || 'placeholder'

export const REVALIDATE_SECONDS = 60
export const DATA_TAG = 'league-data'

// Route every Supabase request through Next's fetch cache so pages are served
// from cache and refreshed at most once a minute, or immediately when the
// admin tools call /api/revalidate.
const db = createClient(supabaseUrl, supabaseAnonKey, {
  auth: { persistSession: false, autoRefreshToken: false },
  global: {
    fetch: (url, options = {}) =>
      fetch(url, { ...options, next: { revalidate: REVALIDATE_SECONDS, tags: [DATA_TAG] } }),
  },
})

async function rows(query, label) {
  try {
    const { data, error } = await query
    if (error) {
      console.error(`[queries] ${label}: ${error.message}`)
      return []
    }
    return data || []
  } catch (err) {
    console.error(`[queries] ${label}: ${err.message}`)
    return []
  }
}

// PostgREST caps a response at 1000 rows, so anything that can exceed that is
// read in pages.
async function allRows(build, label, pageSize = 1000, maxPages = 20) {
  const out = []
  for (let page = 0; page < maxPages; page++) {
    const chunk = await rows(build().range(page * pageSize, (page + 1) * pageSize - 1), label)
    out.push(...chunk)
    if (chunk.length < pageSize) break
  }
  return out
}

async function count(query, label) {
  try {
    const { count: n, error } = await query
    if (error) {
      console.error(`[queries] ${label}: ${error.message}`)
      return null
    }
    return n ?? null
  } catch (err) {
    console.error(`[queries] ${label}: ${err.message}`)
    return null
  }
}

export const getSeasons = cache(async () => {
  const data = await rows(db.from('seasons').select('*').order('season'), 'seasons')
  if (data.length) return data
  // Offline / pre-load fallback, same as the client tools use.
  return Object.entries(SEASON_CONFIG).map(([season, cfg]) => ({
    season: Number(season),
    label: cfg.label,
    start_date: cfg.startDate,
    total_weeks: cfg.totalWeeks,
    is_current: false,
  }))
})

// Resolves the season a page should show: a valid ?season= wins, otherwise
// the admin-set current season.
export const getSeasonContext = cache(async (requested) => {
  const seasons = await getSeasons()
  const currentSeason = resolveCurrentSeason(seasons) ?? 1
  const asked = Number(requested)
  const season = seasons.some(s => s.season === asked) ? asked : currentSeason
  const row = seasons.find(s => s.season === season) || null
  return { seasons, currentSeason, season, row, isCurrent: season === currentSeason }
})

export const getTeams = cache(async (season) =>
  rows(db.from('teams').select('*').eq('season', season).order('division').order('name'), 'teams'))

export const getAllTeams = cache(async () =>
  allRows(() => db.from('teams').select('id,name,division,season,players').order('season').order('division').order('name'), 'all teams'))

export const getStandingsRows = cache(async (season) =>
  rows(db.from('standings').select('*').eq('season', season), 'standings'))

export const getMatches = cache(async (season) =>
  rows(db.from('matches').select('*').eq('season', season).order('created_at', { ascending: false }), 'matches'))

export const getFixtures = cache(async (season) =>
  rows(db.from('fixtures').select('*').eq('season', season).order('week').order('division').order('created_at'), 'fixtures'))

export const getLeaderboards = cache(async (season) =>
  allRows(() => db.from('division_leaderboards').select('*').eq('season', season).order('player_gamertag'), 'leaderboards'))

export const getMatch = cache(async (id) => {
  if (!/^[0-9a-f-]{36}$/i.test(String(id))) return null
  const data = await rows(db.from('matches').select('*').eq('id', id).limit(1), 'match')
  return data[0] || null
})

export const getMatchGames = cache(async (matchId) =>
  rows(db.from('games').select('*').eq('match_id', matchId).order('game_number'), 'games'))

export const getMatchStats = cache(async (matchId) =>
  rows(db.from('player_stats').select('*').eq('match_id', matchId), 'match stats'))

export const getTeamStats = cache(async (teamId) =>
  allRows(() => db.from('player_stats').select('player_gamertag,kills,deaths,assists,damage,damage_taken,game_id').eq('team_id', teamId).order('id'), 'team stats'))

export const getTeamsByIds = cache(async (idsKey) => {
  const ids = idsKey.split(',').filter(Boolean)
  if (!ids.length) return []
  return rows(db.from('teams').select('id,name,division,season,players').in('id', ids), 'teams by id')
})

export const getFreeAgents = cache(async () =>
  rows(db.from('free_agents').select('gamertag,role,notes,registered_at').order('registered_at', { ascending: false }), 'free agents'))

export const getOpenSignups = cache(async (season) =>
  rows(db.from('signups').select('id,created_at,season,group_size,team_name,gamertags,status').eq('status', 'new').eq('season', season).order('created_at', { ascending: false }), 'signups'))

// Whole-league totals for the overview, about page and llms.txt.
export const getLeagueTotals = cache(async () => {
  const [teams, series, games, statLines] = await Promise.all([
    getAllTeams(),
    count(db.from('matches').select('id', { count: 'exact' }).or('team1_maps.gt.0,team2_maps.gt.0').limit(1), 'series count'),
    count(db.from('games').select('id', { count: 'exact' }).limit(1), 'games count'),
    count(db.from('player_stats').select('id', { count: 'exact' }).limit(1), 'stat lines count'),
  ])
  const players = new Set()
  const teamNames = new Set()
  for (const t of teams) {
    teamNames.add(slugify(t.name))
    for (const p of Array.isArray(t.players) ? t.players : []) players.add(String(p).trim().toLowerCase())
  }
  return { players: players.size, teams: teamNames.size, series, games, statLines }
})

// ---- Derived helpers -------------------------------------------------------

export function isPlayed(match) {
  return !!match && !(match.team1_maps === 0 && match.team2_maps === 0)
}

// Standings for one season, grouped by division. Teams with no result yet are
// merged in at zero so a new season shows every team from day one.
export function buildStandings(teams, standingsRows) {
  const byDivision = new Map()
  const seen = new Set(standingsRows.map(s => s.id))
  const merged = [
    ...standingsRows,
    ...teams.filter(t => !seen.has(t.id)).map(t => ({
      id: t.id, name: t.name, division: t.division, players: t.players,
      wins: 0, losses: 0, maps_won: 0, maps_lost: 0, map_diff: 0,
    })),
  ]
  for (const row of merged) {
    if (!byDivision.has(row.division)) byDivision.set(row.division, [])
    byDivision.get(row.division).push(row)
  }
  for (const list of byDivision.values()) {
    list.sort((a, b) => (b.wins - a.wins) || (b.map_diff - a.map_diff) || a.name.localeCompare(b.name))
  }
  return [...byDivision.entries()].sort((a, b) => a[0] - b[0]).map(([division, table]) => ({ division, table }))
}

// Pairs each fixture with its result, in the fixture's own team order.
export function pairFixtures(fixtures, matches) {
  return fixtures.map(fixture => {
    const match = matches.find(m =>
      m.week === fixture.week && m.division === fixture.division &&
      ((m.team1_id === fixture.team1_id && m.team2_id === fixture.team2_id) ||
       (m.team1_id === fixture.team2_id && m.team2_id === fixture.team1_id)))
    if (!isPlayed(match)) return { ...fixture, match: null, score1: null, score2: null }
    const reversed = match.team1_id === fixture.team2_id
    return {
      ...fixture,
      match,
      score1: reversed ? match.team2_maps : match.team1_maps,
      score2: reversed ? match.team1_maps : match.team2_maps,
    }
  })
}

// Results that were entered without a fixture (admin quick-add, old seasons)
// still need to appear in the week-by-week list.
export function orphanResults(fixtures, matches) {
  return matches.filter(m => isPlayed(m) && !fixtures.some(f =>
    f.week === m.week && f.division === m.division &&
    ((f.team1_id === m.team1_id && f.team2_id === m.team2_id) ||
     (f.team1_id === m.team2_id && f.team2_id === m.team1_id))))
    .map(m => ({
      id: `m-${m.id}`, season: m.season, division: m.division, week: m.week,
      team1_id: m.team1_id, team2_id: m.team2_id, scheduled_date: null,
      match: m, score1: m.team1_maps, score2: m.team2_maps,
    }))
}

// The dates a given week of a season covers. Seasons run in 7-day weeks from
// their start date.
export function weekRange(seasonRow, week) {
  if (!seasonRow?.start_date) return null
  const start = new Date(seasonRow.start_date)
  if (Number.isNaN(start.getTime())) return null
  const from = new Date(start.getTime() + (week - 1) * 7 * 86400000)
  const to = new Date(from.getTime() + 6 * 86400000)
  return { from, to }
}

export function currentWeek(seasonRow, now = new Date()) {
  if (!seasonRow?.start_date) return 1
  const days = Math.floor((now - new Date(seasonRow.start_date)) / 86400000)
  return Math.max(1, Math.min(seasonRow.total_weeks || 5, Math.floor(days / 7) + 1))
}

export function seasonEnd(seasonRow) {
  const last = weekRange(seasonRow, seasonRow?.total_weeks || 5)
  return last ? last.to : null
}

// Aggregates raw stat lines into one row per player.
export function aggregatePlayers(statLines) {
  const map = new Map()
  for (const s of statLines) {
    const key = s.player_gamertag
    if (!map.has(key)) map.set(key, { gamertag: key, team_id: s.team_id, games: 0, kills: 0, deaths: 0, assists: 0, damage: 0, damageTaken: 0 })
    const p = map.get(key)
    p.games++
    p.kills += s.kills || 0
    p.deaths += s.deaths || 0
    p.assists += s.assists || 0
    p.damage += s.damage || 0
    p.damageTaken += s.damage_taken || 0
  }
  return [...map.values()].map(p => ({
    ...p,
    kd: p.deaths > 0 ? p.kills / p.deaths : p.kills,
    avgDamage: p.games > 0 ? Math.round(p.damage / p.games) : 0,
    damageDiff: p.damage - p.damageTaken,
  }))
}

// ---- Cross-season records --------------------------------------------------
// Teams are separate rows each season, so anything "all-time" is matched on
// the team's name slug until canonical team identity exists.

export const getAllMatches = cache(async () => {
  const seasons = await getSeasons()
  const lists = await Promise.all(seasons.map(s => getMatches(s.season)))
  return lists.flat()
})

export function buildAllTime(allTeams, allMatches) {
  const slugById = new Map(allTeams.map(t => [t.id, slugify(t.name)]))
  const records = new Map()
  for (const t of [...allTeams].sort((a, b) => a.season - b.season)) {
    const slug = slugify(t.name)
    if (!records.has(slug)) records.set(slug, { slug, name: t.name, seasons: new Set(), bestDivision: t.division, latestSeason: t.season, wins: 0, losses: 0, mapsWon: 0, mapsLost: 0 })
    const r = records.get(slug)
    r.name = t.name
    r.seasons.add(t.season)
    r.bestDivision = Math.min(r.bestDivision, t.division)
    r.latestSeason = Math.max(r.latestSeason, t.season)
  }
  for (const m of allMatches) {
    if (!isPlayed(m)) continue
    const a = records.get(slugById.get(m.team1_id))
    const b = records.get(slugById.get(m.team2_id))
    if (a) { a.mapsWon += m.team1_maps; a.mapsLost += m.team2_maps; if (m.team1_maps > m.team2_maps) a.wins++; else if (m.team1_maps < m.team2_maps) a.losses++ }
    if (b) { b.mapsWon += m.team2_maps; b.mapsLost += m.team1_maps; if (m.team2_maps > m.team1_maps) b.wins++; else if (m.team2_maps < m.team1_maps) b.losses++ }
  }
  return [...records.values()].map(r => ({
    ...r,
    seasons: r.seasons.size,
    played: r.wins + r.losses,
    winRate: r.wins + r.losses > 0 ? r.wins / (r.wins + r.losses) : 0,
    mapDiff: r.mapsWon - r.mapsLost,
  }))
}

// Last few results for a team this season, oldest first: ['W', 'L', ...].
export function formFor(teamId, matches, size = 5) {
  return matches
    .filter(m => isPlayed(m) && (m.team1_id === teamId || m.team2_id === teamId))
    .sort((a, b) => (a.week - b.week) || String(a.created_at).localeCompare(String(b.created_at)))
    .slice(-size)
    .map(m => {
      const mine = m.team1_id === teamId ? m.team1_maps : m.team2_maps
      const theirs = m.team1_id === teamId ? m.team2_maps : m.team1_maps
      return mine > theirs ? 'W' : mine < theirs ? 'L' : 'D'
    })
}

// Every played series between two team names, newest first, scored from
// team A's side.
export function headToHead(slugA, slugB, allTeams, allMatches) {
  const slugById = new Map(allTeams.map(t => [t.id, slugify(t.name)]))
  return allMatches
    .filter(m => isPlayed(m))
    .map(m => ({ m, s1: slugById.get(m.team1_id), s2: slugById.get(m.team2_id) }))
    .filter(x => (x.s1 === slugA && x.s2 === slugB) || (x.s1 === slugB && x.s2 === slugA))
    .map(({ m, s1 }) => ({
      id: m.id, season: m.season, week: m.week, division: m.division,
      a: s1 === slugA ? m.team1_maps : m.team2_maps,
      b: s1 === slugA ? m.team2_maps : m.team1_maps,
    }))
    .sort((x, y) => (y.season - x.season) || (y.week - x.week))
}
