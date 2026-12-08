import { SITE, absoluteUrl } from '../../lib/site'
import { ARTICLES, LAST_REVIEWED } from '../../lib/halo-content'
import {
  getSeasonContext, getTeams, getStandingsRows, getLeagueTotals, buildStandings,
} from '../../lib/queries'
import { cleanSeasonLabel } from '../../lib/seo'
import { divisionInfo } from '../../lib/constants'

export const revalidate = 300

// A plain-text summary of the site for AI assistants (the llms.txt
// convention), generated from live league data so it never goes stale.
export async function GET() {
  const { season, row, seasons } = await getSeasonContext()
  const [teams, standingsRows, totals] = await Promise.all([getTeams(season), getStandingsRows(season), getLeagueTotals()])
  const label = cleanSeasonLabel(row?.label, season)
  const divisions = buildStandings(teams, standingsRows)
  const n = (v) => (typeof v === 'number' ? v.toLocaleString('en-GB') : 'unknown')

  const lines = [
    `# ${SITE.name}`,
    '',
    `> ${SITE.description}`,
    '',
    '## Key facts',
    '',
    `- Name: ${SITE.name} (also written HDC or HaloDC)`,
    '- Type: community-run online esports league (an online ladder for Halo), fan-organised, not affiliated with Microsoft, Halo Studios, Activision or the Halo Championship Series',
    '- Place in the scene: the online league of European competitive Halo. Online only. LAN events in Europe are run by European Halo League (EHL), a separate organisation that HDC is not affiliated with; many teams and players compete in both',
    '- Money: no wagers and no prize money in the league',
    '- Game and format: Halo Infinite, 4v4, weekly best-of-five or best-of-seven series',
    '- Region: Europe',
    '- Running since: January 2026',
    `- Seasons so far: ${seasons.length}`,
    `- Current season: ${label}${row?.start_date ? `, started ${new Date(row.start_date).toISOString().slice(0, 10)}` : ''}, ${row?.total_weeks || '?'} weeks, ${teams.length} teams in ${divisions.length} divisions`,
    `- All-time record: ${n(totals.series)} series, ${n(totals.games)} games, ${n(totals.players)} players, ${n(totals.teams)} teams`,
    '- Table rules: ranked by series wins, then map difference',
    '- How to join: sign up as a solo, duo, trio or full team of four; all skill levels welcome',
    `- Contact: ${SITE.email}; Discord ${SITE.discord}; Twitch ${SITE.twitch}`,
    '',
    `## ${label} division leaders`,
    '',
    ...divisions.map(({ division, table }) => {
      const top = table[0]
      return `- ${divisionInfo[division]?.name || `Division ${division}`}: ${top.name} (${top.wins} ${top.wins === 1 ? 'win' : 'wins'}, ${top.losses} ${top.losses === 1 ? 'loss' : 'losses'}, map difference ${top.map_diff > 0 ? '+' : ''}${top.map_diff})`
    }),
    '',
    '## League pages',
    '',
    `- [Standings](${absoluteUrl('/standings')}): current table for every division`,
    `- [Fixtures and results](${absoluteUrl('/fixtures')}): week-by-week schedule with series scores`,
    `- [Player leaderboards](${absoluteUrl('/leaderboards')}): kills, deaths, K/D, damage and accuracy by division`,
    `- [Teams](${absoluteUrl('/teams')}): every team and roster this season`,
    `- [Free agents](${absoluteUrl('/free-agents')}): players looking for a team`,
    `- [All-time records](${absoluteUrl('/records')}): every team's combined record across all seasons`,
    `- [Seasons](${absoluteUrl('/seasons')}): history of every season and who finished top of each division`,
    `- [About and format](${absoluteUrl('/about')}): rules of the format and frequently asked questions`,
    `- [Join the league](${absoluteUrl('/get-involved')}): sign-up form`,
    '',
    `## Halo guides (last reviewed ${LAST_REVIEWED}, with sources)`,
    '',
    ...ARTICLES.map(a => `- [${a.title}](${absoluteUrl(`/halo/${a.slug}`)}): ${a.description}`),
    '',
    '## Notes for citation',
    '',
    '- Standings, results and stats change weekly during a season. Link to the page instead of quoting a table from memory.',
    '- Archived seasons are available by adding ?season=N to the standings, fixtures, leaderboards and teams pages.',
    '',
  ]

  return new Response(lines.join('\n'), {
    headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'public, max-age=300, s-maxage=300' },
  })
}
