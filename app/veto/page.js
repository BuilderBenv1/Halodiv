import Panel from '../components/ui/Panel'
import PageHeader from '../components/ui/PageHeader'
import VetoStart from './VetoStart'
import { getSeasonContext, getTeams, getStandingsRows, buildStandings } from '../../lib/queries'
import { getLeagueContent } from '../../lib/content'
import { pageMeta } from '../../lib/seo'

export const revalidate = 60

export const metadata = pageMeta({
  title: 'Map Veto: Pick and Ban Maps for Your Series',
  description: 'The Halo Divisional Championship map veto. Two captains ban a map each, then take turns picking the maps and modes for a best-of-five or best-of-seven Halo Infinite series.',
  path: '/veto',
})

const RULES = [
  'Each team bans one map. The higher seed bans first.',
  'The higher seed picks games 1, 3, 5 and 7. The lower seed picks games 2, 4 and 6.',
  'Games 2, 5 and 7 are Slayer. For every other game, the team picking chooses an objective mode as well as the map.',
  'A map can be played at most twice in a series, and not twice on the same mode.',
]

export default async function VetoPage() {
  const { season } = await getSeasonContext()
  const [teams, standingsRows, c] = await Promise.all([getTeams(season), getStandingsRows(season), getLeagueContent()])
  const ranked = buildStandings(teams, standingsRows).flatMap(({ division, table }) =>
    table.map((t, i) => ({ name: t.name, division, rank: i + 1 })))

  return (
    <>
      <PageHeader
        eyebrow="Team tools"
        title="Map veto"
        lede={c('veto.intro')}
        trail={[{ name: 'Map veto', href: '/veto' }]}
      />
      <VetoStart teams={ranked} />
      <section aria-labelledby="veto-rules" className="mt-10 max-w-3xl">
        <h2 id="veto-rules" className="mb-3 font-display text-xl font-semibold text-ink">How the veto works</h2>
        <Panel bodyClassName="px-6 py-5">
          <ol className="list-decimal space-y-2 pl-5 text-sm text-ink-dim marker:text-scan-dim">
            {RULES.map(rule => <li key={rule}>{rule}</li>)}
          </ol>
          <p className="mt-4 text-sm text-ink-dim">
            The site enforces the order and the rules, and anyone with the room link can watch the picks come in.
          </p>
        </Panel>
      </section>
    </>
  )
}
