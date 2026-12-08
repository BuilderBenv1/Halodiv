import Link from 'next/link'
import { notFound } from 'next/navigation'
import Panel from '../../components/ui/Panel'
import PageHeader from '../../components/ui/PageHeader'
import StatTile from '../../components/ui/StatTile'
import JsonLd from '../../components/ui/JsonLd'
import { divisionName } from '../../components/ui/DivisionNav'
import {
  getAllTeams, getSeasons, getTeams, getMatches, getStandingsRows, getTeamStats, aggregatePlayers, isPlayed, formFor,
} from '../../../lib/queries'
import Form from '../../components/ui/Form'
import { resolveCurrentSeason } from '../../../lib/constants'
import { pageMeta, cleanSeasonLabel } from '../../../lib/seo'
import { slugify } from '../../../lib/slug'
import { formatNumber, signed } from '../../../lib/format'
import { SITE, absoluteUrl } from '../../../lib/site'

export const revalidate = 60

// A team is a separate row each season. The page gathers every season that
// used this name and shows one of them: ?season=N if given, else the latest.
async function load(slug, requestedSeason) {
  const [allTeams, seasons] = await Promise.all([getAllTeams(), getSeasons()])
  const entries = allTeams.filter(t => slugify(t.name) === slug).sort((a, b) => b.season - a.season)
  if (entries.length === 0) return null
  const asked = Number(requestedSeason)
  const team = entries.find(t => t.season === asked) || entries[0]
  const latest = entries[0]
  const labelFor = (n) => cleanSeasonLabel(seasons.find(s => s.season === n)?.label, n)
  return { team, entries, latest, seasons, currentSeason: resolveCurrentSeason(seasons), labelFor }
}

const pathFor = (slug, season, latestSeason) => season === latestSeason ? `/teams/${slug}` : `/teams/${slug}?season=${season}`

export async function generateMetadata({ params, searchParams }) {
  const data = await load(params.slug, searchParams?.season)
  if (!data) return { title: 'Team not found', robots: { index: false } }
  const { team, latest, labelFor } = data
  const roster = Array.isArray(team.players) ? team.players.join(', ') : ''
  return pageMeta({
    title: `${team.name} (${labelFor(team.season)}, ${divisionName(team.division)})`,
    description: `${team.name} in ${labelFor(team.season)} of the Halo Divisional Championship: ${divisionName(team.division)} record, roster stats and match history.${roster ? ` Roster: ${roster}.` : ''}`,
    path: pathFor(params.slug, team.season, latest.season),
  })
}

export default async function TeamPage({ params, searchParams }) {
  const data = await load(params.slug, searchParams?.season)
  if (!data) notFound()
  const { team, entries, latest, currentSeason, labelFor } = data
  const label = labelFor(team.season)

  const [seasonTeams, matches, statLines, ...standingsBySeason] = await Promise.all([
    getTeams(team.season), getMatches(team.season), getTeamStats(team.id),
    ...entries.map(e => getStandingsRows(e.season)),
  ])
  const teamName = (id) => seasonTeams.find(t => t.id === id)?.name || 'Unknown'
  const record = (entry, i) => standingsBySeason[i].find(s => s.id === entry.id) || { wins: 0, losses: 0, maps_won: 0, maps_lost: 0, map_diff: 0 }
  const current = record(team, entries.indexOf(team))
  const roster = aggregatePlayers(statLines).sort((a, b) => b.damageDiff - a.damageDiff)
  const teamMatches = matches
    .filter(m => m.team1_id === team.id || m.team2_id === team.id)
    .sort((a, b) => a.week - b.week)
  const standingsHref = team.season === currentSeason ? '/standings' : `/standings?season=${team.season}`
  const players = Array.isArray(team.players) ? team.players : []

  return (
    <>
      <PageHeader
        eyebrow={`${label} · ${divisionName(team.division)}`}
        title={team.name}
        trail={[
          { name: 'Teams', href: team.season === currentSeason ? '/teams' : `/teams?season=${team.season}` },
          { name: team.name, href: pathFor(params.slug, team.season, latest.season) },
        ]}
      >
        {players.length > 0 && <p className="mt-3 text-sm text-ink-dim">Roster: {players.join(' · ')}</p>}
      </PageHeader>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <StatTile label="Series won" value={current.wins} />
        <StatTile label="Series lost" value={current.losses} />
        <StatTile label="Maps won / lost" value={`${current.maps_won}-${current.maps_lost}`} />
        <StatTile label="Map difference" value={`${current.map_diff > 0 ? '+' : ''}${current.map_diff}`} warm />
      </div>
      <p className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-2 text-sm text-ink-dim">
        <span className="flex items-center gap-2">Form <Form results={formFor(team.id, matches)} /></span>
        {entries.length > 1 && (
          <span>
            All-time: {entries.reduce((n, e, i) => n + record(e, i).wins, 0)} wins, {entries.reduce((n, e, i) => n + record(e, i).losses, 0)} losses over {entries.length} seasons
          </span>
        )}
      </p>
      <p className="mt-2 text-sm text-ink-dim">
        See where they sit in the <Link href={`${standingsHref}#division-${team.division}`} className="text-scan hover:text-white">{divisionName(team.division)} table</Link>.
      </p>

      <div className="mt-10 space-y-10">
        <section aria-labelledby="roster-title">
          <h2 id="roster-title" className="mb-3 font-display text-xl font-semibold text-ink">Roster stats, {label}</h2>
          {roster.length === 0 ? (
            <Panel bodyClassName="px-6 py-6 text-sm text-ink-dim">No player stats recorded for this team in {label} yet.</Panel>
          ) : (
            <Panel bodyClassName="overflow-x-auto">
              <table className="data-table text-sm">
                <caption className="sr-only">{team.name} roster stats, {label}</caption>
                <thead>
                  <tr>
                    <th scope="col" className="text-left">Player</th>
                    <th scope="col" className="text-center">Games</th>
                    <th scope="col" className="text-center"><abbr title="Kills">K</abbr></th>
                    <th scope="col" className="text-center"><abbr title="Deaths">D</abbr></th>
                    <th scope="col" className="text-center"><abbr title="Assists">A</abbr></th>
                    <th scope="col" className="text-center">K/D</th>
                    <th scope="col" className="text-center"><abbr title="Average damage per game">Avg dmg</abbr></th>
                    <th scope="col" className="text-center"><abbr title="Damage difference">Dmg +/-</abbr></th>
                  </tr>
                </thead>
                <tbody>
                  {roster.map(p => (
                    <tr key={p.gamertag}>
                      <td className="font-semibold">{p.gamertag}</td>
                      <td className="num text-center text-ink-dim">{p.games}</td>
                      <td className="num text-center">{p.kills}</td>
                      <td className="num text-center text-ink-dim">{p.deaths}</td>
                      <td className="num text-center text-ink-dim">{p.assists}</td>
                      <td className="num text-center">{p.kd.toFixed(2)}</td>
                      <td className="num text-center text-ink-dim">{formatNumber(p.avgDamage)}</td>
                      <td className={`num text-center font-semibold ${p.damageDiff > 0 ? 'text-mjolnir' : p.damageDiff < 0 ? 'text-banished' : 'text-ink-dim'}`}>{signed(p.damageDiff)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </Panel>
          )}
        </section>

        <section aria-labelledby="matches-title">
          <h2 id="matches-title" className="mb-3 font-display text-xl font-semibold text-ink">Matches, {label}</h2>
          {teamMatches.length === 0 ? (
            <Panel bodyClassName="px-6 py-6 text-sm text-ink-dim">No series recorded for this team in {label} yet.</Panel>
          ) : (
            <Panel bodyClassName="overflow-x-auto">
              <table className="data-table text-sm">
                <caption className="sr-only">{team.name} match history, {label}</caption>
                <thead>
                  <tr>
                    <th scope="col" className="text-left">Week</th>
                    <th scope="col" className="text-left">Opponent</th>
                    <th scope="col" className="text-center">Result</th>
                    <th scope="col" className="text-center">Maps</th>
                    <th scope="col" className="text-right"><span className="sr-only">Details</span></th>
                  </tr>
                </thead>
                <tbody>
                  {teamMatches.map(m => {
                    const home = m.team1_id === team.id
                    const mine = home ? m.team1_maps : m.team2_maps
                    const theirs = home ? m.team2_maps : m.team1_maps
                    const opponent = teamName(home ? m.team2_id : m.team1_id)
                    const played = isPlayed(m)
                    return (
                      <tr key={m.id}>
                        <td className="num text-ink-dim">{m.week}</td>
                        <td className="font-semibold">
                          <Link href={team.season === currentSeason ? `/teams/${slugify(opponent)}` : `/teams/${slugify(opponent)}?season=${team.season}`} className="hover:text-scan">{opponent}</Link>
                        </td>
                        <td className={`text-center font-display text-xs font-semibold uppercase tracking-[0.1em] ${!played ? 'text-ink-dim' : mine > theirs ? 'text-mjolnir' : 'text-banished'}`}>
                          {!played ? 'To play' : mine > theirs ? 'Win' : mine < theirs ? 'Loss' : 'Draw'}
                        </td>
                        <td className="num text-center">{played ? `${mine}-${theirs}` : '–'}</td>
                        <td className="text-right">{played && <Link href={`/matches/${m.id}`} className="text-scan hover:text-white">Details</Link>}</td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </Panel>
          )}
        </section>

        {entries.length > 1 && (
          <section aria-labelledby="history-title">
            <h2 id="history-title" className="mb-3 font-display text-xl font-semibold text-ink">Season by season</h2>
            <Panel bodyClassName="overflow-x-auto">
              <table className="data-table text-sm">
                <caption className="sr-only">{team.name} record in each season</caption>
                <thead>
                  <tr>
                    <th scope="col" className="text-left">Season</th>
                    <th scope="col" className="text-left">Division</th>
                    <th scope="col" className="text-center">W</th>
                    <th scope="col" className="text-center">L</th>
                    <th scope="col" className="text-center">Map +/-</th>
                    <th scope="col" className="text-left">Roster</th>
                  </tr>
                </thead>
                <tbody>
                  {entries.map((e, i) => {
                    const r = record(e, i)
                    return (
                      <tr key={e.id}>
                        <td className="whitespace-nowrap font-semibold">
                          <Link href={pathFor(params.slug, e.season, latest.season)} className="hover:text-scan" aria-current={e.id === team.id ? 'true' : undefined}>{labelFor(e.season)}</Link>
                        </td>
                        <td className="whitespace-nowrap text-ink-dim">{divisionName(e.division)}</td>
                        <td className="num text-center">{r.wins}</td>
                        <td className="num text-center">{r.losses}</td>
                        <td className="num text-center">{r.map_diff > 0 ? '+' : ''}{r.map_diff}</td>
                        <td className="text-ink-dim">{Array.isArray(e.players) ? e.players.join(', ') : ''}</td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </Panel>
            <p className="mt-3 text-xs text-ink-dim">Seasons are matched on team name, so a team that changed its name appears as a separate entry.</p>
          </section>
        )}
      </div>

      <JsonLd data={{
        '@context': 'https://schema.org',
        '@type': 'SportsTeam',
        name: team.name,
        sport: 'Halo Infinite',
        url: absoluteUrl(pathFor(params.slug, team.season, latest.season)),
        memberOf: { '@id': `${SITE.url}/#organization` },
        athlete: players.map(p => ({ '@type': 'Person', name: p })),
      }} />
    </>
  )
}
