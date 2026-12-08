import Link from 'next/link'
import Panel from '../components/ui/Panel'
import PageHeader from '../components/ui/PageHeader'
import EmptyState from '../components/ui/EmptyState'
import DivisionNav, { DivisionDot, divisionName } from '../components/ui/DivisionNav'
import { getSeasonContext, getTeams, getStandingsRows, buildStandings } from '../../lib/queries'
import { pageMeta, seasonPath, cleanSeasonLabel } from '../../lib/seo'
import { teamPath } from '../../lib/slug'

export const revalidate = 60

export async function generateMetadata({ searchParams }) {
  const { season, currentSeason, row } = await getSeasonContext(searchParams?.season)
  const label = cleanSeasonLabel(row?.label, season)
  return pageMeta({
    title: `${label} Teams and Rosters`,
    description: `Every team and roster in ${label} of the Halo Divisional Championship, listed by division with their current record.`,
    path: seasonPath('/teams', season, currentSeason),
  })
}

export default async function TeamsPage({ searchParams }) {
  const ctx = await getSeasonContext(searchParams?.season)
  const { season, currentSeason, row } = ctx
  const [teams, standingsRows] = await Promise.all([getTeams(season), getStandingsRows(season)])
  const divisions = buildStandings(teams, standingsRows)
  const label = cleanSeasonLabel(row?.label, season)

  return (
    <>
      <PageHeader
        eyebrow="Rosters"
        title={`${label} teams`}
        lede={`${teams.length} teams across ${divisions.length} ${divisions.length === 1 ? 'division' : 'divisions'}. Open a team for its roster stats and match history.`}
        trail={[{ name: 'Teams', href: '/teams' }]}
        seasonContext={ctx}
      />
      <DivisionNav divisions={divisions.map(d => d.division)} />

      {divisions.length === 0 ? (
        <EmptyState title={`No teams published for ${label} yet`} />
      ) : (
        <div className="space-y-10">
          {divisions.map(({ division, table }) => (
            <section key={division} id={`division-${division}`} aria-labelledby={`division-${division}-title`}>
              <h2 id={`division-${division}-title`} className="mb-3 flex items-center gap-3 font-display text-xl font-semibold text-ink">
                <DivisionDot division={division} /> {divisionName(division)}
              </h2>
              <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
                {[...table].sort((a, b) => a.name.localeCompare(b.name)).map(team => (
                  <li key={team.id}>
                    <Panel small bodyClassName="px-5 py-4">
                      <h3 className="font-display text-lg font-semibold text-ink">
                        <Link href={teamPath(team.name, season, currentSeason)} className="hover:text-scan">{team.name}</Link>
                      </h3>
                      <p className="num mt-1 text-xs text-ink-dim">{team.wins}W {team.losses}L · maps {team.map_diff > 0 ? '+' : ''}{team.map_diff}</p>
                      {Array.isArray(team.players) && team.players.length > 0 && (
                        <ul className="mt-3 space-y-0.5 text-sm text-ink-dim">
                          {team.players.map(p => <li key={p}>{p}</li>)}
                        </ul>
                      )}
                    </Panel>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}
    </>
  )
}
