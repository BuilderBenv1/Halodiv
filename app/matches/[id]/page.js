import Link from 'next/link'
import { notFound } from 'next/navigation'
import Panel from '../../components/ui/Panel'
import PageHeader from '../../components/ui/PageHeader'
import JsonLd from '../../components/ui/JsonLd'
import { divisionName } from '../../components/ui/DivisionNav'
import {
  getMatch, getMatchGames, getMatchStats, getTeamsByIds, getSeasonContext, aggregatePlayers, isPlayed,
  getAllTeams, getAllMatches, headToHead,
} from '../../../lib/queries'
import { pageMeta, cleanSeasonLabel } from '../../../lib/seo'
import { teamPath, slugify } from '../../../lib/slug'
import { formatDate, formatNumber, signed, seriesFormat } from '../../../lib/format'
import { SITE, absoluteUrl } from '../../../lib/site'

export const revalidate = 60

async function load(id) {
  const match = await getMatch(id)
  if (!match) return null
  const [teams, ctx] = await Promise.all([
    getTeamsByIds([match.team1_id, match.team2_id].sort().join(',')),
    getSeasonContext(match.season),
  ])
  const team1 = teams.find(t => t.id === match.team1_id) || { id: match.team1_id, name: 'Unknown' }
  const team2 = teams.find(t => t.id === match.team2_id) || { id: match.team2_id, name: 'Unknown' }
  return { match, team1, team2, ctx, label: cleanSeasonLabel(ctx.row?.label, match.season) }
}

export async function generateMetadata({ params }) {
  const data = await load(params.id)
  if (!data) return { title: 'Match not found', robots: { index: false } }
  const { match, team1, team2, label } = data
  const played = isPlayed(match)
  return pageMeta({
    title: played
      ? `${team1.name} ${match.team1_maps}-${match.team2_maps} ${team2.name} (${label}, Week ${match.week})`
      : `${team1.name} vs ${team2.name} (${label}, Week ${match.week})`,
    description: `${divisionName(match.division)} series between ${team1.name} and ${team2.name} in ${label} of the Halo Divisional Championship${played ? `, finishing ${match.team1_maps}-${match.team2_maps}` : ''}. Game-by-game maps, modes, scores and player stats.`,
    path: `/matches/${match.id}`,
    noindex: !played,
  })
}

function StatsTable({ players, teamNames, caption }) {
  return (
    <div className="overflow-x-auto">
      <table className="data-table text-sm">
        <caption className="sr-only">{caption}</caption>
        <thead>
          <tr>
            <th scope="col" className="text-left">Player</th>
            <th scope="col" className="text-left">Team</th>
            <th scope="col" className="text-center"><abbr title="Kills">K</abbr></th>
            <th scope="col" className="text-center"><abbr title="Deaths">D</abbr></th>
            <th scope="col" className="text-center"><abbr title="Assists">A</abbr></th>
            <th scope="col" className="text-center">K/D</th>
            <th scope="col" className="text-center"><abbr title="Damage dealt">Dmg</abbr></th>
            <th scope="col" className="text-center"><abbr title="Damage taken">Taken</abbr></th>
            <th scope="col" className="text-center"><abbr title="Damage difference">+/-</abbr></th>
          </tr>
        </thead>
        <tbody>
          {players.map(p => (
            <tr key={p.gamertag}>
              <td className="font-semibold">{p.gamertag}</td>
              <td className="text-ink-dim">{teamNames[p.team_id] || ''}</td>
              <td className="num text-center">{p.kills}</td>
              <td className="num text-center text-ink-dim">{p.deaths}</td>
              <td className="num text-center text-ink-dim">{p.assists}</td>
              <td className="num text-center">{p.kd.toFixed(2)}</td>
              <td className="num text-center text-ink-dim">{formatNumber(p.damage)}</td>
              <td className="num text-center text-ink-dim">{formatNumber(p.damageTaken)}</td>
              <td className={`num text-center font-semibold ${p.damageDiff > 0 ? 'text-mjolnir' : p.damageDiff < 0 ? 'text-banished' : 'text-ink-dim'}`}>{signed(p.damageDiff)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

export default async function MatchPage({ params }) {
  const data = await load(params.id)
  if (!data) notFound()
  const { match, team1, team2, ctx, label } = data
  const [games, stats, allTeams, allMatches] = await Promise.all([
    getMatchGames(match.id), getMatchStats(match.id), getAllTeams(), getAllMatches(),
  ])
  const meetings = headToHead(slugify(team1.name), slugify(team2.name), allTeams, allMatches)
  const others = meetings.filter(x => x.id !== match.id)
  const h2h = { a: meetings.filter(x => x.a > x.b).length, b: meetings.filter(x => x.b > x.a).length }
  const played = isPlayed(match)
  const teamNames = { [team1.id]: team1.name, [team2.id]: team2.name }
  const withTeam = (lines) => aggregatePlayers(lines).map(p => ({ ...p, team_id: lines.find(l => l.player_gamertag === p.gamertag)?.team_id }))
  const series = withTeam(stats).sort((a, b) => b.kills - a.kills)
  const fixturesHref = ctx.isCurrent ? '/fixtures' : `/fixtures?season=${match.season}`
  const win1 = match.team1_maps > match.team2_maps
  const win2 = match.team2_maps > match.team1_maps

  return (
    <>
      <PageHeader
        eyebrow={`${label} · ${divisionName(match.division)} · Week ${match.week}`}
        title={`${team1.name} vs ${team2.name}`}
        trail={[
          { name: 'Fixtures & results', href: fixturesHref },
          { name: `${team1.name} vs ${team2.name}`, href: `/matches/${match.id}` },
        ]}
      />

      <Panel accent bodyClassName="px-6 py-8">
        <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-4 sm:gap-8">
          <Link href={teamPath(team1.name, match.season, ctx.currentSeason)} className={`text-right font-display text-xl font-bold hover:text-scan sm:text-3xl ${win1 ? 'text-ink' : 'text-ink-dim'}`}>{team1.name}</Link>
          {played ? (
            <div className="num text-4xl font-semibold sm:text-6xl">
              <span className={win1 ? 'text-spartan' : 'text-ink-dim'}>{match.team1_maps}</span>
              <span className="mx-2 text-scan-dim">-</span>
              <span className={win2 ? 'text-spartan' : 'text-ink-dim'}>{match.team2_maps}</span>
            </div>
          ) : (
            <div className="font-display text-lg uppercase tracking-[0.1em] text-ink-dim">vs</div>
          )}
          <Link href={teamPath(team2.name, match.season, ctx.currentSeason)} className={`font-display text-xl font-bold hover:text-scan sm:text-3xl ${win2 ? 'text-ink' : 'text-ink-dim'}`}>{team2.name}</Link>
        </div>
        <p className="mt-4 text-center text-sm text-ink-dim">
          {played
            ? <>{seriesFormat(match.team1_maps, match.team2_maps)} series{match.confirmed_at ? <> · confirmed {formatDate(match.confirmed_at)}</> : null}</>
            : 'This series has not been played yet.'}
        </p>
      </Panel>

      {played && (
        <div className="mt-10 space-y-10">
          <section aria-labelledby="games-title">
            <h2 id="games-title" className="mb-3 font-display text-xl font-semibold text-ink">Game by game</h2>
            {games.length === 0 ? (
              <Panel bodyClassName="px-6 py-6 text-sm text-ink-dim">
                Only the series score was recorded for this match, so there is no game-by-game breakdown.
              </Panel>
            ) : (
              <Panel bodyClassName="overflow-x-auto">
                <table className="data-table text-sm">
                  <caption className="sr-only">Games in this series</caption>
                  <thead>
                    <tr>
                      <th scope="col" className="w-12 text-left">#</th>
                      <th scope="col" className="text-left">Mode</th>
                      <th scope="col" className="text-left">Map</th>
                      <th scope="col" className="text-center">{team1.name}</th>
                      <th scope="col" className="text-center">{team2.name}</th>
                      <th scope="col" className="text-left">Winner</th>
                      <th scope="col" className="text-right">Length</th>
                    </tr>
                  </thead>
                  <tbody>
                    {games.map(g => (
                      <tr key={g.id}>
                        <td className="num text-ink-dim">{g.game_number}</td>
                        <td className="font-semibold">{g.game_variant || '–'}</td>
                        <td>{g.map || '–'}</td>
                        <td className={`num text-center ${g.winner_team_id === team1.id ? 'text-mjolnir' : 'text-ink-dim'}`}>{g.team1_score ?? '–'}</td>
                        <td className={`num text-center ${g.winner_team_id === team2.id ? 'text-mjolnir' : 'text-ink-dim'}`}>{g.team2_score ?? '–'}</td>
                        <td className="text-ink-dim">{g.is_tie ? 'Tie' : teamNames[g.winner_team_id] || '–'}</td>
                        <td className="num text-right text-ink-dim">{g.duration || '–'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </Panel>
            )}
          </section>

          <section aria-labelledby="series-stats-title">
            <h2 id="series-stats-title" className="mb-3 font-display text-xl font-semibold text-ink">Series stats</h2>
            {series.length === 0 ? (
              <Panel bodyClassName="px-6 py-6 text-sm text-ink-dim">
                No player stats were recorded for this series, only the result.
              </Panel>
            ) : (
              <Panel><StatsTable players={series} teamNames={teamNames} caption="Player totals across the series" /></Panel>
            )}
          </section>

          {series.length > 0 && games.map(g => {
            const lines = withTeam(stats.filter(s => s.game_id === g.id)).sort((a, b) => b.kills - a.kills)
            if (lines.length === 0) return null
            return (
              <section key={g.id} aria-labelledby={`game-${g.game_number}-title`}>
                <h3 id={`game-${g.game_number}-title`} className="mb-3 font-display text-lg font-semibold text-ink">
                  Game {g.game_number}: {g.game_variant} on {g.map}
                </h3>
                <Panel small><StatsTable players={lines} teamNames={teamNames} caption={`Player stats for game ${g.game_number}`} /></Panel>
              </section>
            )
          })}
        </div>
      )}

      {others.length > 0 && (
        <section aria-labelledby="h2h-title" className="mt-10">
          <h2 id="h2h-title" className="mb-1 font-display text-xl font-semibold text-ink">Head to head</h2>
          <p className="mb-3 text-sm text-ink-dim">
            All-time series between these two team names: {team1.name} {h2h.a}, {team2.name} {h2h.b}.
          </p>
          <Panel bodyClassName="overflow-x-auto">
            <table className="data-table text-sm">
              <caption className="sr-only">Previous meetings between {team1.name} and {team2.name}</caption>
              <thead>
                <tr>
                  <th scope="col" className="text-left">Season</th>
                  <th scope="col" className="text-left">Week</th>
                  <th scope="col" className="text-left">Division</th>
                  <th scope="col" className="text-center">{team1.name}</th>
                  <th scope="col" className="text-center">{team2.name}</th>
                  <th scope="col" className="text-right"><span className="sr-only">Details</span></th>
                </tr>
              </thead>
              <tbody>
                {others.map(x => (
                  <tr key={x.id}>
                    <td className="whitespace-nowrap">Season {x.season}</td>
                    <td className="num text-ink-dim">{x.week}</td>
                    <td className="whitespace-nowrap text-ink-dim">{divisionName(x.division)}</td>
                    <td className={`num text-center ${x.a > x.b ? 'text-mjolnir' : 'text-ink-dim'}`}>{x.a}</td>
                    <td className={`num text-center ${x.b > x.a ? 'text-mjolnir' : 'text-ink-dim'}`}>{x.b}</td>
                    <td className="text-right"><Link href={`/matches/${x.id}`} className="text-scan hover:text-white">Details</Link></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Panel>
        </section>
      )}

      <JsonLd data={{
        '@context': 'https://schema.org',
        '@type': 'SportsEvent',
        name: `${team1.name} vs ${team2.name}`,
        description: `${SITE.name} ${label}, ${divisionName(match.division)}, week ${match.week}${played ? `. Final score ${match.team1_maps}-${match.team2_maps}.` : '.'}`,
        sport: 'Halo Infinite',
        ...(match.confirmed_at && played ? { startDate: new Date(match.confirmed_at).toISOString().slice(0, 10) } : {}),
        eventAttendanceMode: 'https://schema.org/OnlineEventAttendanceMode',
        location: { '@type': 'VirtualLocation', url: absoluteUrl(`/matches/${match.id}`) },
        competitor: [
          { '@type': 'SportsTeam', name: team1.name, url: absoluteUrl(`/teams/${teamPath(team1.name).split('/').pop()}`) },
          { '@type': 'SportsTeam', name: team2.name, url: absoluteUrl(`/teams/${teamPath(team2.name).split('/').pop()}`) },
        ],
        organizer: { '@id': `${SITE.url}/#organization` },
        url: absoluteUrl(`/matches/${match.id}`),
      }} />
    </>
  )
}
