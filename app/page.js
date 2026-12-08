import Link from 'next/link'
import Image from 'next/image'
import Panel from './components/ui/Panel'
import SectionLabel from './components/ui/SectionLabel'
import StatTile from './components/ui/StatTile'
import ScoreLine from './components/ui/ScoreLine'
import Countdown from './components/ui/Countdown'
import JsonLd from './components/ui/JsonLd'
import { DivisionDot, divisionName } from './components/ui/DivisionNav'
import {
  getSeasonContext, getTeams, getStandingsRows, getMatches, getFixtures, getOpenSignups, getLeagueTotals,
  buildStandings, pairFixtures, isPlayed, currentWeek, weekRange, seasonEnd,
} from '../lib/queries'
import { SITE, SPONSORS, absoluteUrl } from '../lib/site'
import { ARTICLES } from '../lib/halo-content'
import { cleanSeasonLabel } from '../lib/seo'
import { formatNumber, formatRange } from '../lib/format'
import { slugify } from '../lib/slug'

export const revalidate = 60

export default async function OverviewPage() {
  const { season, row, seasons } = await getSeasonContext()
  const [teams, standingsRows, matches, fixtures, signups, totals] = await Promise.all([
    getTeams(season), getStandingsRows(season), getMatches(season), getFixtures(season),
    getOpenSignups(season), getLeagueTotals(),
  ])

  const label = cleanSeasonLabel(row?.label, season)
  const teamName = (id) => teams.find(t => t.id === id)?.name || 'Unknown'
  const divisions = buildStandings(teams, standingsRows)
  const played = matches.filter(isPlayed)
  const totalWeeks = row?.total_weeks || 5
  const end = seasonEnd(row)
  const finished = end ? Date.now() > end.getTime() + 86400000 : false
  const week = currentWeek(row)
  const range = weekRange(row, week)
  const weekCloses = range ? new Date(range.to.getTime() + 86400000) : null
  const upcoming = pairFixtures(fixtures, matches).filter(f => !f.match && f.week === week).slice(0, 8)
  const rostered = new Set(teams.flatMap(t => Array.isArray(t.players) ? t.players.map(p => String(p).toLowerCase()) : []))

  return (
    <div className="space-y-14">
      {/* Hero */}
      <section aria-labelledby="hero-title">
        <Panel accent bodyClassName="relative overflow-hidden px-6 py-10 sm:px-10 sm:py-14">
          <div className="grid items-center gap-8 lg:grid-cols-[1fr_auto]">
            <div>
              <div className="eyebrow mb-3">European competitive Halo · online league · since January 2026</div>
              <h1 id="hero-title" className="font-display text-4xl font-bold leading-[1.05] text-ink sm:text-5xl xl:text-6xl">
                Halo Divisional Championship
              </h1>
              <p className="mt-4 max-w-2xl text-lg text-ink-dim">
                The online ladder for European competitive Halo. Teams of four are ranked in divisions, play a series a week, and every result and stat line goes on the record. No wagers and no prize money: you play for your place in the table.
              </p>
              <div className="mt-7 flex flex-wrap items-center gap-3">
                <Link href="/get-involved" className="btn btn-primary">Join the league</Link>
                <Link href="/standings" className="btn btn-ghost">{label} standings</Link>
              </div>
              {!finished && (
                <p className="mt-6 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-ink-dim">
                  <span className="font-display font-semibold uppercase tracking-[0.1em] text-spartan">{label} · week {week} of {totalWeeks}</span>
                  {range && <span>{formatRange(range)}</span>}
                  {weekCloses && <span>closes in <Countdown to={weekCloses.toISOString()} className="text-ink" /></span>}
                </p>
              )}
            </div>
            <Image src="/logo.png" alt="Halo Divisional Championship Europe crest" width={240} height={240} priority className="glow hidden h-60 w-60 lg:block" />
          </div>
        </Panel>
      </section>

      {/* Stat tiles */}
      <section aria-labelledby="scan-title">
        <SectionLabel eyebrow="Scan" title={`${label} at a glance`} id="scan-title" />
        <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
          <StatTile label="Teams" value={teams.length} />
          <StatTile label="Rostered players" value={rostered.size} />
          <StatTile label="Divisions" value={divisions.length} />
          <StatTile label="Series played" value={played.length} />
          <StatTile label="Weeks remaining" value={finished ? 0 : Math.max(0, totalWeeks - week)} warm />
        </div>
        <p className="mt-4 text-sm text-ink-dim">
          Across all {seasons.length} seasons so far: {formatNumber(totals.series)} series, {formatNumber(totals.games)} games,{' '}
          {formatNumber(totals.players)} players and {formatNumber(totals.teams)} teams. See the <Link href="/records" className="text-scan hover:text-white">all-time records</Link> or <Link href="/seasons" className="text-scan hover:text-white">every season</Link>.
        </p>
      </section>

      <div className="grid gap-10 xl:grid-cols-2">
        {/* Recent results */}
        <section aria-labelledby="feed-title">
          <SectionLabel eyebrow="Feed" title="Latest results" id="feed-title" href="/fixtures" linkLabel="All fixtures" />
          {played.length === 0 ? (
            <Panel bodyClassName="px-6 py-8 text-sm text-ink-dim">
              No results in yet for {label}. The first series of the season will show here as soon as a team submits it.
            </Panel>
          ) : (
            <Panel bodyClassName="py-1">
              <ul>
                {played.slice(0, 8).map(m => (
                  <ScoreLine
                    key={m.id}
                    team1={teamName(m.team1_id)}
                    team2={teamName(m.team2_id)}
                    score1={m.team1_maps}
                    score2={m.team2_maps}
                    href={`/matches/${m.id}`}
                    meta={`${divisionName(m.division)} · Week ${m.week}`}
                  />
                ))}
              </ul>
            </Panel>
          )}
        </section>

        {/* Upcoming */}
        <section aria-labelledby="schedule-title">
          <SectionLabel eyebrow="Schedule" title={`Still to play in week ${week}`} id="schedule-title" href="/fixtures" linkLabel="Full schedule" />
          {upcoming.length === 0 ? (
            <Panel bodyClassName="px-6 py-8 text-sm text-ink-dim">
              {finished
                ? <>The {label} schedule is complete. <Link href="/get-involved" className="text-scan hover:text-white">Sign up</Link> to play in the next season.</>
                : <>Nothing outstanding for week {week}. Check the <Link href="/fixtures" className="text-scan hover:text-white">full fixture list</Link> for the weeks ahead.</>}
            </Panel>
          ) : (
            <Panel bodyClassName="py-1">
              <ul>
                {upcoming.map(f => (
                  <ScoreLine
                    key={f.id}
                    team1={teamName(f.team1_id)}
                    team2={teamName(f.team2_id)}
                    score1={null}
                    score2={null}
                    meta={divisionName(f.division)}
                  />
                ))}
              </ul>
            </Panel>
          )}
        </section>
      </div>

      {/* Standings preview */}
      <section aria-labelledby="ladder-title">
        <SectionLabel eyebrow="Ladder" title="Top of each division" id="ladder-title" href="/standings" linkLabel="Full standings" />
        {divisions.length === 0 ? (
          <Panel bodyClassName="px-6 py-8 text-sm text-ink-dim">Teams for {label} have not been published yet.</Panel>
        ) : (
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {divisions.map(({ division, table }) => (
              <Panel key={division} bodyClassName="p-0">
                <div className="flex items-center gap-2 px-4 py-3">
                  <DivisionDot division={division} />
                  <h3 className="font-display text-sm font-semibold uppercase tracking-[0.1em] text-ink">
                    <Link href={`/standings#division-${division}`} className="hover:text-scan">{divisionName(division)}</Link>
                  </h3>
                </div>
                <table className="data-table text-sm">
                  <thead>
                    <tr><th className="text-left">#</th><th className="text-left">Team</th><th className="text-center">W</th><th className="text-center">L</th><th className="text-center">+/-</th></tr>
                  </thead>
                  <tbody>
                    {table.slice(0, 5).map((t, i) => (
                      <tr key={t.id}>
                        <td className={`num w-8 ${i === 0 ? 'text-spartan' : 'text-ink-dim'}`}>{i + 1}</td>
                        <td className="font-semibold"><Link href={`/teams/${slugify(t.name)}`} className="hover:text-scan">{t.name}</Link></td>
                        <td className="num text-center">{t.wins}</td>
                        <td className="num text-center">{t.losses}</td>
                        <td className={`num text-center ${t.map_diff > 0 ? 'text-mjolnir' : t.map_diff < 0 ? 'text-banished' : 'text-ink-dim'}`}>{t.map_diff > 0 ? '+' : ''}{t.map_diff}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </Panel>
            ))}
          </div>
        )}
      </section>

      {/* How it works */}
      <section aria-labelledby="how-title">
        <SectionLabel eyebrow="Briefing" title="How the league works" id="how-title" href="/about" linkLabel="Format in full" />
        <div className="grid gap-4 md:grid-cols-3">
          {[
            { n: '01', t: 'Sign up alone or with friends', d: 'Enter as a solo, duo or trio and the admins place you in a team, or bring a full team of four.' },
            { n: '02', t: 'Get placed in a division', d: 'Teams are grouped by skill so the series you play are close. Every division has its own table.' },
            { n: '03', t: 'Play one series a week', d: 'Arrange your match with the other team, play it, then submit the result with a Leaf scrim link. Standings and stats update from there.' },
          ].map(step => (
            <Panel key={step.n} bodyClassName="px-5 py-5">
              <div className="num text-sm text-scan-dim">{step.n}</div>
              <h3 className="mt-2 font-display text-lg font-semibold text-ink">{step.t}</h3>
              <p className="mt-2 text-sm text-ink-dim">{step.d}</p>
            </Panel>
          ))}
        </div>
      </section>

      <div className="grid gap-10 xl:grid-cols-[1fr_1.4fr]">
        {/* Free agents */}
        <section aria-labelledby="reserve-title">
          <SectionLabel eyebrow="Reserve" title="Looking for a team" id="reserve-title" href="/free-agents" linkLabel="Free agents" />
          <Panel bodyClassName="px-5 py-5">
            <p className="text-sm text-ink-dim">
              <span className="num text-2xl font-semibold text-ink">{signups.length}</span>{' '}
              open {signups.length === 1 ? 'signup' : 'signups'} waiting to be placed for {label}.
            </p>
            {signups.length > 0 && (
              <ul className="mt-4 space-y-2 text-sm">
                {signups.slice(0, 3).map(s => (
                  <li key={s.id} className="flex items-center justify-between gap-3 border-t border-edge pt-2">
                    <span className="truncate font-semibold text-ink">{(s.gamertags || []).join(', ')}</span>
                    <span className="shrink-0 text-xs text-ink-dim">{['', 'Solo', 'Duo', 'Trio', 'Full team'][s.group_size] || ''}</span>
                  </li>
                ))}
              </ul>
            )}
            <Link href="/get-involved" className="btn btn-ghost mt-5">Add your name</Link>
          </Panel>
        </section>

        {/* Halo hub teaser */}
        <section aria-labelledby="intel-title">
          <SectionLabel eyebrow="Intel" title="Where Halo is heading" id="intel-title" href="/halo" linkLabel="Halo in 2027">
            Official Halo Infinite esports has wound down and a new studio is building the next game. We keep a sourced, dated summary of what is actually confirmed.
          </SectionLabel>
          <ul className="space-y-3">
            {ARTICLES.map(a => (
              <li key={a.slug}>
                <Panel small bodyClassName="px-5 py-4">
                  <h3 className="font-display text-base font-semibold text-ink">
                    <Link href={`/halo/${a.slug}`} className="hover:text-scan">{a.title}</Link>
                  </h3>
                  <p className="mt-1 text-sm text-ink-dim">{a.description}</p>
                </Panel>
              </li>
            ))}
          </ul>
        </section>
      </div>

      {/* Partners */}
      <section aria-labelledby="partners-title">
        <SectionLabel eyebrow="Partners" title="Supported by" id="partners-title" />
        <ul className="flex flex-wrap gap-3">
          {SPONSORS.map(s => (
            <li key={s.href}>
              <a href={s.href} target="_blank" rel="noopener noreferrer" className="block border border-edge bg-panel px-5 py-3 font-display text-sm font-semibold uppercase tracking-[0.08em] text-ink-dim hover:border-scan-dim hover:text-ink">
                {s.name}
              </a>
            </li>
          ))}
        </ul>
        <p className="mt-4 text-sm text-ink-dim">
          Want to sponsor a division, cast matches or help run the league? <Link href="/get-involved#contact" className="text-scan hover:text-white">Get in touch</Link>.
        </p>
      </section>

      {row?.start_date && (
        <JsonLd data={{
          '@context': 'https://schema.org',
          '@type': 'SportsEvent',
          name: `${SITE.name} ${label}`,
          description: `${label} of the ${SITE.name}: ${teams.length} teams across ${divisions.length} divisions playing weekly Halo Infinite 4v4 series over ${totalWeeks} weeks.`,
          sport: 'Halo Infinite',
          startDate: new Date(row.start_date).toISOString().slice(0, 10),
          ...(end ? { endDate: end.toISOString().slice(0, 10) } : {}),
          eventAttendanceMode: 'https://schema.org/OnlineEventAttendanceMode',
          eventStatus: 'https://schema.org/EventScheduled',
          location: { '@type': 'VirtualLocation', url: absoluteUrl('/fixtures') },
          organizer: { '@id': `${SITE.url}/#organization` },
          url: absoluteUrl('/standings'),
        }} />
      )}
    </div>
  )
}
