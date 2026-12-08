// Site-wide facts used by metadata, structured data, the shell and llms.txt.
// One place to change a link when the Discord invite or the domain moves.

export const SITE = {
  url: 'https://www.halodc.co.uk',
  name: 'Halo Divisional Championship',
  shortName: 'HDC',
  tagline: 'The online league of the European competitive Halo scene',
  description:
    'Halo Divisional Championship (HDC) is the online league of the European competitive Halo scene: Halo Infinite 4v4, teams ranked in skill-based divisions, one series a week, with standings, results and player stats on record for every match. Played for your place in the table, not for money.',
  founded: '2026-01-12',
  email: 'EuropeanhaloDL@gmail.com',
  discord: 'https://discord.gg/UJRCRR63',
  twitch: 'https://www.twitch.tv/halodivchampionship',
  contactName: 'Phoenix (foinika) on Discord',
}

export const SPONSORS = [
  { name: 'PuntHub', href: 'https://punthub.co.uk' },
  { name: 'xCloudBot', href: 'https://xcloudbot.co.uk' },
  { name: 'The Automation Agency', href: 'https://www.automation-agency.co.uk/' },
  { name: 'AI Guys', href: 'https://www.ai-guys.co.uk/' },
]

export const NAV = [
  { href: '/', label: 'Overview', short: 'Home' },
  { href: '/standings', label: 'Standings', short: 'Table' },
  { href: '/fixtures', label: 'Fixtures & results', short: 'Fixtures' },
  { href: '/leaderboards', label: 'Leaderboards', short: 'Stats' },
  { href: '/teams', label: 'Teams' },
  { href: '/free-agents', label: 'Free agents' },
  { href: '/records', label: 'All-time records' },
  { href: '/seasons', label: 'Seasons' },
  { href: '/halo', label: 'Halo in 2027' },
  { href: '/about', label: 'About & format' },
  { href: '/get-involved', label: 'Join the league', short: 'Join' },
]

export const TOOL_NAV = [
  { href: '/veto', label: 'Map veto' },
  { href: '/submit', label: 'Submit a result' },
  { href: '/admin', label: 'Admin' },
]

export function absoluteUrl(path = '/') {
  return `${SITE.url}${path.startsWith('/') ? path : `/${path}`}`
}
