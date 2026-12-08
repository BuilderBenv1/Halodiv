import Link from 'next/link'
import Panel from '../components/ui/Panel'
import PageHeader from '../components/ui/PageHeader'
import EmptyState from '../components/ui/EmptyState'
import DivisionNav, { DivisionDot, divisionName } from '../components/ui/DivisionNav'
import Form from '../components/ui/Form'
import { getSeasonContext, getTeams, getStandingsRows, getMatches, buildStandings, formFor } from '../../lib/queries'
import { pageMeta, seasonPath, cleanSeasonLabel } from '../../lib/seo'
import { teamPath } from '../../lib/slug'

export const revalidate = 60

export async function generateMetadata({ searchParams }) {
  const { season, currentSeason, row } = await getSeasonContext(searchParams?.season)
  const label = cleanSeasonLabel(row?.label, season)
  return pageMeta({
    title: `${label} Standings`,
    description: `Division-by-division league tables for ${label} of the Halo Divisional Championship: wins, losses, maps won and lost, and map difference for every team.`,
    path: seasonPath('/standings', season, currentSeason),
  })
}

export default async function StandingsPage({ searchParams }) {
  const ctx = await getSeasonContext(searchParams?.season)
  const { season, currentSeason, row } = ctx
  const [teams, standingsRows, matches] = await Promise.all([getTeams(season), getStandingsRows(season), getMatches(season)])
  const divisions = buildStandings(teams, standingsRows)
  const label = cleanSeasonLabel(row?.label, season)

  return (
    <>
      <PageHeader
        eyebrow="Ladder"
        title={`${label} standings`}
        lede="Teams are ranked by series wins, then by map difference. Series are best of five or best of seven."
        trail={[{ name: 'Standings', href: '/standings' }]}
        seasonContext={ctx}
      />
      <DivisionNav divisions={divisions.map(d => d.division)} />

      {divisions.length === 0 ? (
        <EmptyState title={`No teams published for ${label} yet`}>
          Once the admins confirm the divisions, every team appears here at zero and the table fills in as results arrive.
        </EmptyState>
      ) : (
        <div className="space-y-10">
          {divisions.map(({ division, table }) => (
            <section key={division} id={`division-${division}`} aria-labelledby={`division-${division}-title`}>
              <h2 id={`division-${division}-title`} className="mb-3 flex items-center gap-3 font-display text-xl font-semibold text-ink">
                <DivisionDot division={division} /> {divisionName(division)}
              </h2>
              <Panel bodyClassName="overflow-x-auto">
                <table className="data-table text-sm">
                  <caption className="sr-only">{divisionName(division)} table, {label}</caption>
                  <thead>
                    <tr>
                      <th scope="col" className="w-12 text-left">#</th>
                      <th scope="col" className="text-left">Team</th>
                      <th scope="col" className="text-center"><abbr title="Series played">P</abbr></th>
                      <th scope="col" className="text-center"><abbr title="Series won">W</abbr></th>
                      <th scope="col" className="text-center"><abbr title="Series lost">L</abbr></th>
                      <th scope="col" className="text-center"><abbr title="Maps won">MW</abbr></th>
                      <th scope="col" className="text-center"><abbr title="Maps lost">ML</abbr></th>
                      <th scope="col" className="text-center"><abbr title="Map difference">+/-</abbr></th>
                      <th scope="col" className="hidden text-left sm:table-cell">Form</th>
                    </tr>
                  </thead>
                  <tbody>
                    {table.map((team, i) => (
                      <tr key={team.id}>
                        <td className={`num text-base font-semibold ${i === 0 ? 'text-spartan' : 'text-ink-dim'}`}>{i + 1}</td>
                        <td>
                          <Link href={teamPath(team.name, season, currentSeason)} className="font-semibold text-ink hover:text-scan">{team.name}</Link>
                          {Array.isArray(team.players) && team.players.length > 0 && (
                            <div className="mt-0.5 hidden text-xs text-ink-dim md:block">{team.players.join(' · ')}</div>
                          )}
                        </td>
                        <td className="num text-center text-ink-dim">{team.wins + team.losses}</td>
                        <td className="num text-center">{team.wins}</td>
                        <td className="num text-center">{team.losses}</td>
                        <td className="num text-center text-ink-dim">{team.maps_won}</td>
                        <td className="num text-center text-ink-dim">{team.maps_lost}</td>
                        <td className={`num text-center font-semibold ${team.map_diff > 0 ? 'text-mjolnir' : team.map_diff < 0 ? 'text-banished' : 'text-ink-dim'}`}>
                          {team.map_diff > 0 ? '+' : ''}{team.map_diff}
                        </td>
                        <td className="hidden sm:table-cell"><Form results={formFor(team.id, matches)} /></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </Panel>
            </section>
          ))}
        </div>
      )}
    </>
  )
}
