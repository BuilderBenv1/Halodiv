import Link from 'next/link'
import Panel from '../components/ui/Panel'
import PageHeader from '../components/ui/PageHeader'
import EmptyState from '../components/ui/EmptyState'
import { divisionName } from '../components/ui/DivisionNav'
import { getAllTeams, getAllMatches, getSeasons, buildAllTime } from '../../lib/queries'
import { resolveCurrentSeason } from '../../lib/constants'
import { pageMeta } from '../../lib/seo'

export const revalidate = 60

export const metadata = pageMeta({
  title: 'All-Time Team Records',
  description: 'The all-time ladder of the Halo Divisional Championship: every team\'s series wins, losses, win rate and map difference across every season of European online Halo league play since January 2026.',
  path: '/records',
})

export default async function RecordsPage() {
  const [allTeams, allMatches, seasons] = await Promise.all([getAllTeams(), getAllMatches(), getSeasons()])
  const currentSeason = resolveCurrentSeason(seasons)
  const table = buildAllTime(allTeams, allMatches)
    .filter(r => r.played > 0)
    .sort((a, b) => ((b.wins - b.losses) - (a.wins - a.losses)) || (b.winRate - a.winRate) || (b.mapDiff - a.mapDiff))

  return (
    <>
      <PageHeader
        eyebrow="Service record"
        title="All-time team records"
        lede={`Every series from every season, added up. ${table.length} teams have a result on record across ${seasons.length} seasons. Ranked by series difference (wins minus losses), then win rate.`}
        trail={[{ name: 'Records', href: '/records' }]}
      />

      {table.length === 0 ? (
        <EmptyState title="No results on record yet" />
      ) : (
        <Panel bodyClassName="overflow-x-auto">
          <table className="data-table text-sm">
            <caption className="sr-only">All-time team records across every season</caption>
            <thead>
              <tr>
                <th scope="col" className="w-12 text-left">#</th>
                <th scope="col" className="text-left">Team</th>
                <th scope="col" className="text-center">Seasons</th>
                <th scope="col" className="text-left">Highest division</th>
                <th scope="col" className="text-center"><abbr title="Series played">P</abbr></th>
                <th scope="col" className="text-center"><abbr title="Series won">W</abbr></th>
                <th scope="col" className="text-center"><abbr title="Series lost">L</abbr></th>
                <th scope="col" className="text-center">Win %</th>
                <th scope="col" className="text-center"><abbr title="Maps won and lost">Maps</abbr></th>
                <th scope="col" className="text-center"><abbr title="Map difference">+/-</abbr></th>
              </tr>
            </thead>
            <tbody>
              {table.map((r, i) => (
                <tr key={r.slug}>
                  <td className={`num font-semibold ${i < 3 ? 'text-spartan' : 'text-ink-dim'}`}>{i + 1}</td>
                  <td className="whitespace-nowrap font-semibold">
                    <Link href={`/teams/${r.slug}`} className="hover:text-scan">{r.name}</Link>
                    {r.latestSeason === currentSeason && <span className="ml-2 font-display text-[0.65rem] font-semibold uppercase tracking-[0.1em] text-scan-dim">Active</span>}
                  </td>
                  <td className="num text-center text-ink-dim">{r.seasons}</td>
                  <td className="whitespace-nowrap text-ink-dim">{divisionName(r.bestDivision)}</td>
                  <td className="num text-center text-ink-dim">{r.played}</td>
                  <td className="num text-center">{r.wins}</td>
                  <td className="num text-center">{r.losses}</td>
                  <td className="num text-center">{Math.round(r.winRate * 100)}%</td>
                  <td className="num text-center text-ink-dim">{r.mapsWon}-{r.mapsLost}</td>
                  <td className={`num text-center font-semibold ${r.mapDiff > 0 ? 'text-mjolnir' : r.mapDiff < 0 ? 'text-banished' : 'text-ink-dim'}`}>{r.mapDiff > 0 ? '+' : ''}{r.mapDiff}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Panel>
      )}
      <p className="mt-4 max-w-3xl text-xs text-ink-dim">
        Records are matched on team name, so a team that changed its name between seasons is counted as two teams, and two different rosters that used the same name are counted as one.
      </p>
    </>
  )
}
