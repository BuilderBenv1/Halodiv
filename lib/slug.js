// URL slugs for teams. Lowercase, non-alphanumerics collapsed to single
// hyphens, trimmed — the same rule the planned `franchises.slug` column uses,
// so team URLs stay the same when that table arrives.

export function slugify(name) {
  const slug = String(name || '')
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
  return slug || 'team'
}

export function teamPath(name, season, currentSeason) {
  const base = `/teams/${slugify(name)}`
  return season && currentSeason && season !== currentSeason ? `${base}?season=${season}` : base
}
