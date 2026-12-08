import { SITE } from './site'

// Per-page metadata: title, description, canonical and matching Open Graph.
// `path` should include ?season=N for archived-season views so those pages
// are indexed as themselves and not folded into the current season.
export function pageMeta({ title, description, path, type = 'website', noindex = false, absoluteTitle = false }) {
  return {
    title: absoluteTitle ? { absolute: title } : title,
    description,
    alternates: { canonical: path },
    openGraph: {
      type,
      siteName: SITE.name,
      locale: 'en_GB',
      url: path,
      title: absoluteTitle ? title : `${title} | ${SITE.name}`,
      description,
    },
    twitter: { card: 'summary_large_image', title, description },
    ...(noindex ? { robots: { index: false, follow: true } } : {}),
  }
}

export function seasonPath(path, season, currentSeason) {
  return season === currentSeason ? path : `${path}?season=${season}`
}

export function cleanSeasonLabel(label, season) {
  return (label || `Season ${season}`).replace(/\s*\(.*\)\s*$/, '')
}
