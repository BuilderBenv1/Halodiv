import Link from 'next/link'
import Panel from '../components/ui/Panel'
import PageHeader from '../components/ui/PageHeader'
import JsonLd from '../components/ui/JsonLd'
import { getSeasonContext, getTeams, getLeagueTotals } from '../../lib/queries'
import { pageMeta, cleanSeasonLabel } from '../../lib/seo'
import { formatNumber } from '../../lib/format'
import { SITE } from '../../lib/site'

export const revalidate = 60

export const metadata = pageMeta({
  title: 'About the League: Format, Divisions and FAQ',
  description: 'What the Halo Divisional Championship is and how it works: Halo Infinite 4v4, skill-based divisions, weekly best-of-five and best-of-seven series, how results and stats are recorded, and how to join.',
  path: '/about',
})

export default async function AboutPage() {
  const { season, row, seasons } = await getSeasonContext()
  const [teams, totals] = await Promise.all([getTeams(season), getLeagueTotals()])
  const label = cleanSeasonLabel(row?.label, season)
  const divisionCount = new Set(teams.map(t => t.division)).size
  const weekCounts = seasons.map(s => s.total_weeks).filter(Boolean)
  const minWeeks = Math.min(...weekCounts)
  const maxWeeks = Math.max(...weekCounts)

  // Plain-text answers: used for the visible FAQ and the FAQPage markup.
  const faqs = [
    {
      q: 'What is the Halo Divisional Championship?',
      a: `The Halo Divisional Championship (HDC) is the online league of the European competitive Halo scene. Teams of four play Halo Infinite in skill-based divisions, one series a week, and every result and player stat is published on this site. Think of an old-style online ladder, for Halo only and without the money. It has run since January 2026 and is now in ${label}.`,
    },
    {
      q: 'Is there prize money, or do teams play for money?',
      a: 'No. There are no wagers and no prize money in the league. Teams play for their place in the table and for a record that is kept across seasons.',
    },
    {
      q: 'Does HDC run LAN events? Is it part of European Halo League?',
      a: 'HDC is online only and is not affiliated with European Halo League (EHL). EHL runs scrims, tournaments and the European LAN events. The two are separate organisations in the same scene, and many HDC teams and players also compete at EHL events.',
    },
    {
      q: 'Who can play?',
      a: 'All skill levels are welcome. The league is organised for European players, and teams are grouped into divisions so that you play opponents at a similar level.',
    },
    {
      q: 'Do I need a full team to sign up?',
      a: 'No. You can sign up as a solo, a duo or a trio and the admins will place you in a team, or you can enter a full team of four.',
    },
    {
      q: 'How are series scored and how is the table decided?',
      a: 'Each fixture is a best-of-five or best-of-seven series. Teams are ranked by series wins, and ties are broken on map difference (maps won minus maps lost).',
    },
    {
      q: 'Which modes and maps are played?',
      a: 'Halo Infinite 4v4 on competitive settings. Series recorded so far include Slayer, Capture the Flag, Oddball, Strongholds and King of the Hill, on maps such as Recharge, Live Fire, Lattice, Aquarius, Streets, Vacancy, Origin, Solitude, Empyrean and Forbidden.',
    },
    {
      q: 'How long is a season?',
      a: minWeeks === maxWeeks
        ? `Seasons run for ${maxWeeks} weeks, with one series per team each week.`
        : `Seasons so far have run between ${minWeeks} and ${maxWeeks} weeks, with one series per team each week. ${label} is ${row?.total_weeks || maxWeeks} weeks long.`,
    },
    {
      q: 'How are results and stats recorded?',
      a: 'After a series, a team submits the Leaf scrim link for it. Leaf is a Halo Infinite stats site that groups the games of a series together. The league reads the maps, modes, scores and player stats from it, and the standings and leaderboards update.',
    },
    {
      q: 'Is this an official Halo esports league?',
      a: 'No. HDC is a fan-run community league. It is not affiliated with, endorsed by or sponsored by Microsoft, Halo Studios, Activision or the Halo Championship Series.',
    },
    {
      q: 'Is competitive Halo still going?',
      a: 'Yes, at community level. The official Halo Championship Series ran its last full Halo Infinite season in 2025 and a smaller calendar of partnered events in 2026. Organised 4v4 continues through community leagues like this one while the next Halo game is in development.',
    },
    {
      q: 'What happens when the next Halo game comes out?',
      a: 'The league format of divisions, weekly series and published stats is not tied to one game. When the next Halo title with competitive multiplayer arrives, the plan is to run HDC seasons on it.',
    },
  ]

  return (
    <>
      <PageHeader
        eyebrow="Briefing"
        title="About the Halo Divisional Championship"
        lede="The online league of the European competitive Halo scene: Halo Infinite 4v4, a division for every skill level, one series a week."
        trail={[{ name: 'About & format', href: '/about' }]}
      />

      <div className="grid gap-10 xl:grid-cols-[1.5fr_1fr]">
        <div className="prose-hdc">
          <h2 className="!mt-0">The short version</h2>
          <p>
            HDC is a league, not a one-off tournament. Teams are placed in divisions by skill, each team plays one series a week against another team in its division, and the table is settled over the season. It started in January 2026 and has run {seasons.length} seasons since, with {formatNumber(totals.series)} series and {formatNumber(totals.games)} games on record.
          </p>
          <p>
            {label} has {teams.length} teams in {divisionCount} divisions. The <Link href="/standings">standings</Link>, <Link href="/fixtures">fixtures and results</Link>, <Link href="/leaderboards">player leaderboards</Link> and <Link href="/records">all-time records</Link> are all public.
          </p>

          <h2>Where it fits in the scene</h2>
          <p>
            HDC is the online side: a ladder you play from home, for standing and not for money. The LAN side of European Halo is run by European Halo League, a separate organisation that HDC is not affiliated with. Plenty of teams do both, and the <Link href="/halo/european-halo-scene">guide to the European scene</Link> explains who runs what.
          </p>

          <h2>Format</h2>
          <ul>
            <li><strong>Game:</strong> Halo Infinite, 4v4.</li>
            <li><strong>Divisions:</strong> teams are grouped by skill, and each division has its own table.</li>
            <li><strong>Fixtures:</strong> one series per team per week, arranged between the two teams.</li>
            <li><strong>Series:</strong> best of five or best of seven.</li>
            <li><strong>Table:</strong> ranked by series wins, then map difference.</li>
            <li><strong>Results:</strong> submitted with a Leaf scrim link, which carries the maps, scores and player stats.</li>
          </ul>

          <h2>Joining</h2>
          <p>
            Sign up on the <Link href="/get-involved">join page</Link> as a solo, duo, trio or full team, and join the <a href={SITE.discord} target="_blank" rel="noopener noreferrer">Discord server</a>, where announcements and match scheduling happen. Players waiting for a team are listed under <Link href="/free-agents">free agents</Link>.
          </p>

          <h2>Questions and answers</h2>
          {faqs.map(f => (
            <div key={f.q}>
              <h3>{f.q}</h3>
              <p>{f.a}</p>
            </div>
          ))}
        </div>

        <aside className="space-y-4">
          <Panel bodyClassName="px-6 py-6">
            <div className="eyebrow mb-2">On record</div>
            <dl className="grid grid-cols-2 gap-4 text-sm">
              {[
                ['Seasons', seasons.length],
                ['Series played', formatNumber(totals.series)],
                ['Games played', formatNumber(totals.games)],
                ['Players', formatNumber(totals.players)],
                ['Teams', formatNumber(totals.teams)],
                ['Player stat lines', formatNumber(totals.statLines)],
              ].map(([k, v]) => (
                <div key={k}>
                  <dd className="num text-2xl font-semibold text-ink">{v}</dd>
                  <dt className="mt-1 font-display text-xs font-semibold uppercase tracking-[0.1em] text-ink-dim">{k}</dt>
                </div>
              ))}
            </dl>
          </Panel>
          <Panel bodyClassName="px-6 py-6">
            <div className="eyebrow mb-2">Contact</div>
            <ul className="space-y-1 text-sm text-ink-dim">
              <li><a className="text-scan hover:text-white" href={SITE.discord} target="_blank" rel="noopener noreferrer">Discord server</a></li>
              <li><a className="text-scan hover:text-white" href={SITE.twitch} target="_blank" rel="noopener noreferrer">Twitch channel</a></li>
              <li><a className="text-scan hover:text-white" href={`mailto:${SITE.email}`}>{SITE.email}</a></li>
              <li>{SITE.contactName}</li>
            </ul>
            <Link href="/get-involved" className="btn btn-primary mt-5">Join the league</Link>
          </Panel>
        </aside>
      </div>

      <JsonLd data={{
        '@context': 'https://schema.org',
        '@type': 'FAQPage',
        mainEntity: faqs.map(f => ({
          '@type': 'Question',
          name: f.q,
          acceptedAnswer: { '@type': 'Answer', text: f.a },
        })),
      }} />
    </>
  )
}
