import { SITE } from '../lib/site'
import { ARTICLES, LAST_REVIEWED } from '../lib/halo-content'
import { getSeasons, getAllTeams, getMatches, isPlayed } from '../lib/queries'
import { resolveCurrentSeason } from '../lib/constants'
import { slugify } from '../lib/slug'

export const revalidate = 3600

export default async function sitemap() {
  const [seasons, allTeams] = await Promise.all([getSeasons(), getAllTeams()])
  const currentSeason = resolveCurrentSeason(seasons)
  const now = new Date()
  const url = (path) => `${SITE.url}${path}`
  const entries = []

  entries.push({ url: url('/'), lastModified: now, changeFrequency: 'daily', priority: 1 })
  for (const path of ['/standings', '/fixtures', '/leaderboards', '/teams', '/free-agents']) {
    entries.push({ url: url(path), lastModified: now, changeFrequency: 'daily', priority: 0.9 })
  }
  entries.push({ url: url('/get-involved'), lastModified: now, changeFrequency: 'monthly', priority: 0.9 })
  entries.push({ url: url('/about'), lastModified: now, changeFrequency: 'monthly', priority: 0.8 })
  entries.push({ url: url('/seasons'), lastModified: now, changeFrequency: 'weekly', priority: 0.7 })
  entries.push({ url: url('/records'), lastModified: now, changeFrequency: 'weekly', priority: 0.7 })
  entries.push({ url: url('/halo'), lastModified: new Date(LAST_REVIEWED), changeFrequency: 'weekly', priority: 0.8 })
  for (const a of ARTICLES) {
    entries.push({ url: url(`/halo/${a.slug}`), lastModified: new Date(LAST_REVIEWED), changeFrequency: 'weekly', priority: 0.8 })
  }

  // Archived seasons: each view is its own indexable page.
  for (const s of seasons) {
    if (s.season === currentSeason) continue
    for (const path of ['/standings', '/fixtures', '/leaderboards', '/teams']) {
      entries.push({ url: url(`${path}?season=${s.season}`), changeFrequency: 'yearly', priority: 0.4 })
    }
  }

  // One URL per team name (its latest season).
  const latestBySlug = new Map()
  for (const t of allTeams) {
    const slug = slugify(t.name)
    if (!latestBySlug.has(slug) || latestBySlug.get(slug) < t.season) latestBySlug.set(slug, t.season)
  }
  for (const [slug, season] of latestBySlug) {
    entries.push({
      url: url(`/teams/${slug}`),
      changeFrequency: season === currentSeason ? 'weekly' : 'yearly',
      priority: season === currentSeason ? 0.7 : 0.3,
    })
  }

  // Every played series.
  const matchLists = await Promise.all(seasons.map(s => getMatches(s.season)))
  for (const list of matchLists) {
    for (const m of list) {
      if (!isPlayed(m)) continue
      entries.push({
        url: url(`/matches/${m.id}`),
        lastModified: m.confirmed_at ? new Date(m.confirmed_at) : undefined,
        changeFrequency: 'yearly',
        priority: m.season === currentSeason ? 0.5 : 0.2,
      })
    }
  }

  return entries
}
