import Link from 'next/link'
import Panel from '../components/ui/Panel'
import PageHeader from '../components/ui/PageHeader'
import EmptyState from '../components/ui/EmptyState'
import ScoreLine from '../components/ui/ScoreLine'
import { DivisionDot, divisionName } from '../components/ui/DivisionNav'
import {
  getSeasonContext, getTeams, getMatches, getFixtures, pairFixtures, orphanResults, weekRange, currentWeek,
} from '../../lib/queries'
import { pageMeta, seasonPath, cleanSeasonLabel } from '../../lib/seo'
import { formatRange } from '../../lib/format'

export const revalidate = 60

export async function generateMetadata({ searchParams }) {
  const { season, currentSeason, row } = await getSeasonContext(searchParams?.season)
  const label = cleanSeasonLabel(row?.label, season)
  return pageMeta({
    title: `${label} Fixtures and Results`,
    description: `Week-by-week fixtures and series results for every division in ${label} of the Halo Divisional Championship, with map scores and player stats for each match.`,
    path: seasonPath('/fixtures', season, currentSeason),
  })
}

export default async function FixturesPage({ searchParams }) {
  const ctx = await getSeasonContext(searchParams?.season)
  const { season, row, isCurrent } = ctx
  const [teams, matches, fixtures] = await Promise.all([getTeams(season), getMatches(season), getFixtures(season)])
  const label = cleanSeasonLabel(row?.label, season)
  const teamName = (id) => teams.find(t => t.id === id)?.name || 'Unknown'

  const all = [...pairFixtures(fixtures, matches), ...orphanResults(fixtures, matches)]
  const totalWeeks = Math.max(row?.total_weeks || 5, ...all.map(f => f.week), 1)
  const thisWeek = isCurrent ? currentWeek(row) : null
  const weeks = Array.from({ length: totalWeeks }, (_, i) => i + 1)

  return (
    <>
      <PageHeader
        eyebrow="Schedule"
        title={`${label} fixtures and results`}
        lede="Each team plays one series per week. Open a completed series for the game-by-game scores and player stats."
        trail={[{ name: 'Fixtures & results', href: '/fixtures' }]}
        seasonContext={ctx}
      />

      {all.length === 0 ? (
        <EmptyState title={`No fixtures published for ${label} yet`}>
          The schedule appears here as soon as the admins generate it.
        </EmptyState>
      ) : (
        <>
          <nav aria-label="Weeks" className="mb-6 flex flex-wrap gap-2">
            {weeks.map(w => (
              <a
                key={w}
                href={`#week-${w}`}
                className={`border px-3 py-2 font-display text-xs font-semibold uppercase tracking-[0.08em] ${w === thisWeek ? 'border-spartan/60 text-spartan' : 'border-edge bg-panel text-ink-dim hover:border-scan-dim hover:text-ink'}`}
              >
                Week {w}
              </a>
            ))}
          </nav>

          <div className="space-y-10">
            {weeks.map(w => {
              const weekFixtures = all.filter(f => f.week === w)
              const divisions = [...new Set(weekFixtures.map(f => f.division))].sort((a, b) => a - b)
              const range = weekRange(row, w)
              return (
                <section key={w} id={`week-${w}`} aria-labelledby={`week-${w}-title`}>
                  <div className="mb-3 flex flex-wrap items-baseline gap-x-3 gap-y-1">
                    <h2 id={`week-${w}-title`} className="font-display text-xl font-semibold text-ink">Week {w}</h2>
                    {range && <span className="text-sm text-ink-dim">{formatRange(range)}</span>}
                    {w === thisWeek && <span className="font-display text-xs font-semibold uppercase tracking-[0.1em] text-spartan">This week</span>}
                  </div>
                  {weekFixtures.length === 0 ? (
                    <p className="text-sm text-ink-dim">No fixtures scheduled for this week.</p>
                  ) : (
                    <div className="grid gap-4 xl:grid-cols-2 2xl:grid-cols-3">
                      {divisions.map(d => (
                        <Panel key={d} bodyClassName="py-1">
                          <h3 className="flex items-center gap-2 px-4 py-2 font-display text-xs font-semibold uppercase tracking-[0.1em] text-ink-dim">
                            <DivisionDot division={d} /> {divisionName(d)}
                          </h3>
                          <ul>
                            {weekFixtures.filter(f => f.division === d).map(f => (
                              <ScoreLine
                                key={f.id}
                                team1={teamName(f.team1_id)}
                                team2={teamName(f.team2_id)}
                                score1={f.score1}
                                score2={f.score2}
                                href={f.match ? `/matches/${f.match.id}` : undefined}
                              />
                            ))}
                          </ul>
                        </Panel>
                      ))}
                    </div>
                  )}
                </section>
              )
            })}
          </div>
          <p className="mt-10 text-sm text-ink-dim">
            Played your series? <Link href="/submit" className="text-scan hover:text-white">Submit the result</Link> with your Leaf scrim link.
          </p>
        </>
      )}
    </>
  )
}
