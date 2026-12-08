import Link from 'next/link'
import Panel from '../components/ui/Panel'
import PageHeader from '../components/ui/PageHeader'
import { DivisionDot, divisionName } from '../components/ui/DivisionNav'
import {
  getSeasons, getAllTeams, getStandingsRows, getMatches, getLeagueTotals, buildStandings, isPlayed, seasonEnd,
} from '../../lib/queries'
import { resolveCurrentSeason } from '../../lib/constants'
import { pageMeta, cleanSeasonLabel } from '../../lib/seo'
import { teamPath } from '../../lib/slug'
import { formatDate, formatNumber } from '../../lib/format'

export const revalidate = 60

export const metadata = pageMeta({
  title: 'Every Season: History and Division Winners',
  description: 'The full history of the Halo Divisional Championship: every season since January 2026 with dates, team counts, series played and the team that finished top of each division.',
  path: '/seasons',
})

export default async function SeasonsPage() {
  const [seasons, allTeams, totals] = await Promise.all([getSeasons(), getAllTeams(), getLeagueTotals()])
  const currentSeason = resolveCurrentSeason(seasons)
  const ordered = [...seasons].sort((a, b) => b.season - a.season)
  const perSeason = await Promise.all(ordered.map(async s => {
    const [standingsRows, matches] = await Promise.all([getStandingsRows(s.season), getMatches(s.season)])
    const teams = allTeams.filter(t => t.season === s.season)
    return { s, teams, divisions: buildStandings(teams, standingsRows), played: matches.filter(isPlayed).length }
  }))

  return (
    <>
      <PageHeader
        eyebrow="Archive"
        title="Every season of the Halo Divisional Championship"
        lede={`${seasons.length} seasons since January 2026: ${formatNumber(totals.series)} series, ${formatNumber(totals.games)} games and ${formatNumber(totals.players)} players so far.`}
        trail={[{ name: 'Seasons', href: '/seasons' }]}
      />

      <div className="space-y-8">
        {perSeason.map(({ s, teams, divisions, played }) => {
          const label = cleanSeasonLabel(s.label, s.season)
          const isCurrent = s.season === currentSeason
          const end = seasonEnd(s)
          const q = isCurrent ? '' : `?season=${s.season}`
          return (
            <section key={s.season} aria-labelledby={`season-${s.season}-title`}>
              <Panel accent={isCurrent} bodyClassName="px-6 py-6">
                <div className="flex flex-wrap items-baseline justify-between gap-3">
                  <h2 id={`season-${s.season}-title`} className="font-display text-2xl font-semibold text-ink">{label}</h2>
                  {isCurrent && <span className="font-display text-xs font-semibold uppercase tracking-[0.1em] text-spartan">In progress</span>}
                </div>
                <p className="mt-1 text-sm text-ink-dim">
                  {s.start_date ? <>{formatDate(s.start_date)}{end ? <> to {formatDate(end)}</> : null} · </> : null}
                  {s.total_weeks} weeks · {teams.length} teams · {divisions.length} {divisions.length === 1 ? 'division' : 'divisions'} · {played} series played
                </p>

                {divisions.length > 0 && (
                  <>
                    <h3 className="mt-5 font-display text-xs font-semibold uppercase tracking-[0.1em] text-ink-dim">
                      {isCurrent ? 'Current division leaders' : 'Finished top of the table'}
                    </h3>
                    <ul className="mt-2 grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
                      {divisions.map(({ division, table }) => {
                        const top = table[0]
                        return (
                          <li key={division} className="flex items-center gap-3 border border-edge bg-void px-4 py-3">
                            <DivisionDot division={division} />
                            <div className="min-w-0">
                              <div className="text-xs text-ink-dim">{divisionName(division)}</div>
                              <Link href={teamPath(top.name, s.season, currentSeason)} className="block truncate font-semibold text-ink hover:text-scan">{top.name}</Link>
                            </div>
                            <span className="num ml-auto shrink-0 text-sm text-ink-dim">{top.wins}-{top.losses}</span>
                          </li>
                        )
                      })}
                    </ul>
                  </>
                )}

                <div className="mt-5 flex flex-wrap gap-x-5 gap-y-2 text-sm">
                  <Link href={`/standings${q}`} className="text-scan hover:text-white">Standings</Link>
                  <Link href={`/fixtures${q}`} className="text-scan hover:text-white">Fixtures and results</Link>
                  <Link href={`/leaderboards${q}`} className="text-scan hover:text-white">Leaderboards</Link>
                  <Link href={`/teams${q}`} className="text-scan hover:text-white">Teams</Link>
                </div>
              </Panel>
            </section>
          )
        })}
      </div>
    </>
  )
}
