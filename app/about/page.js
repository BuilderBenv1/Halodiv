import Link from 'next/link'
import Panel from '../components/ui/Panel'
import PageHeader from '../components/ui/PageHeader'
import JsonLd from '../components/ui/JsonLd'
import { getSeasonContext, getTeams, getLeagueTotals } from '../../lib/queries'
import { pageMeta, cleanSeasonLabel } from '../../lib/seo'
import { formatNumber } from '../../lib/format'
import { SITE } from '../../lib/site'
import { getLeagueContent, lines, paragraphs } from '../../lib/content'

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
  const c = await getLeagueContent()
  // Plain-text answers: used for the visible FAQ and the FAQPage markup.
  const faqs = c('about.faq')
  const format = lines(c('about.format'))

  return (
    <>
      <PageHeader
        eyebrow="Briefing"
        title="About the Halo Divisional Championship"
        lede={c('about.lede')}
        trail={[{ name: 'About & format', href: '/about' }]}
      />

      <div className="grid gap-10 xl:grid-cols-[1.5fr_1fr]">
        <div className="prose-hdc">
          <h2 className="!mt-0">The short version</h2>
          {paragraphs(c('about.short')).map((text, n) => <p key={n}>{text}</p>)}
          <p>
            See the <Link href="/standings">standings</Link>, <Link href="/fixtures">fixtures and results</Link>, <Link href="/leaderboards">player leaderboards</Link> and <Link href="/records">all-time records</Link>.
          </p>

          <h2>Where it fits in the scene</h2>
          {paragraphs(c('about.scene')).map((text, n) => <p key={n}>{text}</p>)}
          <p>
            The <Link href="/halo/european-halo-scene">guide to the European scene</Link> explains who runs what.
          </p>

          <h2>Format</h2>
          <ul>
            {format.map((rule, n) => {
              const cut = rule.indexOf(':')
              return cut > 0 && cut < 30
                ? <li key={n}><strong>{rule.slice(0, cut + 1)}</strong>{rule.slice(cut + 1)}</li>
                : <li key={n}>{rule}</li>
            })}
          </ul>

          <h2>Joining</h2>
          <p>
            Sign up on the <Link href="/get-involved">join page</Link> as a solo, duo, trio or full team, and join the <a href={SITE.discord} target="_blank" rel="noopener noreferrer">Discord server</a>, where announcements and match scheduling happen. Players waiting for a team are listed under <Link href="/free-agents">free agents</Link>.
          </p>

          <h2>Questions and answers</h2>
          {faqs.map((f, n) => (
            <div key={n}>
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
