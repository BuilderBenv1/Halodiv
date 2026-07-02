// Shared, framework-agnostic constants + season helpers.

export const divisionInfo = {
  1: { name: 'Division One', color: '#FFD700' },
  2: { name: 'Division Two', color: '#C0C0C0' },
  3: { name: 'Division Three', color: '#CD7F32' },
  4: { name: 'Division Four', color: '#4A90A4' },
  5: { name: 'Division Five', color: '#8B5CF6' },
  6: { name: 'Division Six', color: '#EC4899' },
}

// Pre-load / offline fallback only. Once the DB `seasons` table loads, it is
// authoritative (see lib helpers below and page.js).
export const SEASON_CONFIG = {
  1: { startDate: '2026-01-12T00:00:00Z', totalWeeks: 5, label: 'Season 1 (Archived)' },
  2: { startDate: '2026-03-02T00:00:00Z', totalWeeks: 5, label: 'Season 2 (Archived)' },
  3: { startDate: '2026-04-27T00:00:00Z', totalWeeks: 5, label: 'Season 3 (Archived)' },
  4: { startDate: '2026-06-22T00:00:00Z', totalWeeks: 5, label: 'Season 4' },
}

// `seasons` is the array loaded from the DB (rows: {season,label,start_date,total_weeks,is_current}).
export function getTotalWeeks(seasons, season) {
  const row = Array.isArray(seasons) ? seasons.find(s => s.season === season) : null
  return row?.total_weeks || SEASON_CONFIG[season]?.totalWeeks || 5
}

export function getSeasonLabel(seasons, season) {
  const row = Array.isArray(seasons) ? seasons.find(s => s.season === season) : null
  return row?.label || SEASON_CONFIG[season]?.label || `Season ${season}`
}

export function getStartDate(seasons, season) {
  const row = Array.isArray(seasons) ? seasons.find(s => s.season === season) : null
  return row?.start_date || SEASON_CONFIG[season]?.startDate || null
}

export function resolveCurrentSeason(seasons) {
  if (!Array.isArray(seasons) || seasons.length === 0) return null
  const current = seasons.find(s => s.is_current)
  if (current) return current.season
  return Math.max(...seasons.map(s => s.season))
}
