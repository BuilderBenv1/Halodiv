// Server-side access to the editable page text. Overrides are stored in the
// `site_content` table (one row per slot); anything without a row uses the
// default written in content-slots.js. If the table does not exist yet the
// site simply runs on its defaults.

import { createClient } from '@supabase/supabase-js'
import { cache } from 'react'
import { CONTENT_SLOTS } from './content-slots'
import { DATA_TAG, REVALIDATE_SECONDS } from './queries'

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://placeholder.supabase.co'
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || 'placeholder'

const db = createClient(supabaseUrl, supabaseAnonKey, {
  auth: { persistSession: false, autoRefreshToken: false },
  global: {
    fetch: (url, options = {}) =>
      fetch(url, { ...options, next: { revalidate: REVALIDATE_SECONDS, tags: [DATA_TAG] } }),
  },
})

export const getContentOverrides = cache(async () => {
  try {
    const { data, error } = await db.from('site_content').select('key,value')
    if (error) return {}
    const out = {}
    for (const row of data || []) {
      if (CONTENT_SLOTS[row.key]) out[row.key] = row.value
    }
    return out
  } catch {
    return {}
  }
})

function fill(text, vars) {
  return String(text).replace(/\{(\w+)\}/g, (match, name) => (vars && vars[name] !== undefined && vars[name] !== null ? String(vars[name]) : match))
}

// Returns c(key): the text for a slot, with {placeholders} filled from vars.
export async function getContent(vars = {}) {
  const overrides = await getContentOverrides()
  return function c(key) {
    const slot = CONTENT_SLOTS[key]
    if (!slot) return ''
    const value = overrides[key] !== undefined ? overrides[key] : slot.default
    if (slot.type === 'faq') {
      return (Array.isArray(value) ? value : slot.default).map(item => ({ q: fill(item.q, vars), a: fill(item.a, vars) }))
    }
    return fill(typeof value === 'string' ? value : slot.default, vars)
  }
}

export function lines(text) {
  return String(text || '').split('\n').map(l => l.trim()).filter(Boolean)
}

export function paragraphs(text) {
  return String(text || '').split(/\n\s*\n/).map(p => p.trim()).filter(Boolean)
}

// The usual case: page text with the live league numbers filled in.
export const getLeagueContent = cache(async () => {
  const { getSeasonContext, getTeams, getLeagueTotals } = await import('./queries')
  const { season, row, seasons } = await getSeasonContext()
  const [teams, totals] = await Promise.all([getTeams(season), getLeagueTotals()])
  const n = (v) => (typeof v === 'number' ? v.toLocaleString('en-GB') : '')
  return getContent({
    season: (row?.label || `Season ${season}`).replace(/\s*\(.*\)\s*$/, ''),
    teams: teams.length,
    divisions: new Set(teams.map(t => t.division)).size,
    weeks: row?.total_weeks || '',
    seasons: seasons.length,
    series: n(totals.series),
    games: n(totals.games),
    players: n(totals.players),
  })
})
