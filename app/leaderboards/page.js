import Panel from '../components/ui/Panel'
import PageHeader from '../components/ui/PageHeader'
import EmptyState from '../components/ui/EmptyState'
import SortableLeaderboard from '../components/ui/SortableLeaderboard'
import DivisionNav, { DivisionDot, divisionName } from '../components/ui/DivisionNav'
import { getSeasonContext, getLeaderboards } from '../../lib/queries'
import { pageMeta, seasonPath, cleanSeasonLabel } from '../../lib/seo'

export const revalidate = 60

export async function generateMetadata({ searchParams }) {
  const { season, currentSeason, row } = await getSeasonContext(searchParams?.season)
  const label = cleanSeasonLabel(row?.label, season)
  return pageMeta({
    title: `${label} Player Leaderboards`,
    description: `Player stats for ${label} of the Halo Divisional Championship by division: kills, deaths, assists, K/D, damage dealt and taken, and accuracy across every recorded game.`,
    path: seasonPath('/leaderboards', season, currentSeason),
  })
}

export default async function LeaderboardsPage({ searchParams }) {
  const ctx = await getSeasonContext(searchParams?.season)
  const { season, row, isCurrent } = ctx
  const rows = await getLeaderboards(season)
  const label = cleanSeasonLabel(row?.label, season)
  const divisions = [...new Set(rows.map(r => r.division))].sort((a, b) => a - b)

  return (
    <>
      <PageHeader
        eyebrow="Stats"
        title={`${label} player leaderboards`}
        lede="Totals across every game with recorded stats this season. Sorted by K/D to start; select any column heading to re-sort."
        trail={[{ name: 'Leaderboards', href: '/leaderboards' }]}
        seasonContext={ctx}
      />
      <DivisionNav divisions={divisions} />

      {divisions.length === 0 ? (
        <EmptyState title={`No player stats recorded for ${label} yet`}>
          Stats appear once the first series of the season is submitted with a Leaf scrim link.
        </EmptyState>
      ) : (
        <div className="space-y-10">
          {divisions.map(d => {
            const divisionRows = rows.filter(r => r.division === d).sort((a, b) => (b.overall_kd || 0) - (a.overall_kd || 0))
            return (
              <section key={d} id={`division-${d}`} aria-labelledby={`division-${d}-title`}>
                <h2 id={`division-${d}-title`} className="mb-3 flex items-center gap-3 font-display text-xl font-semibold text-ink">
                  <DivisionDot division={d} /> {divisionName(d)}
                  <span className="text-sm font-normal text-ink-dim">{divisionRows.length} players</span>
                </h2>
                <Panel>
                  <SortableLeaderboard
                    rows={divisionRows}
                    caption={`${divisionName(d)} player leaderboard, ${label}`}
                    teamQuery={isCurrent ? '' : `?season=${season}`}
                  />
                </Panel>
              </section>
            )
          })}
        </div>
      )}
    </>
  )
}
