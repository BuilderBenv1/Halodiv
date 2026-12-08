import Link from 'next/link'
import Panel from '../components/ui/Panel'
import PageHeader from '../components/ui/PageHeader'
import EmptyState from '../components/ui/EmptyState'
import { getSeasonContext, getOpenSignups, getFreeAgents } from '../../lib/queries'
import { pageMeta, cleanSeasonLabel } from '../../lib/seo'
import { formatDate } from '../../lib/format'
import { SITE } from '../../lib/site'

export const revalidate = 60

export const metadata = pageMeta({
  title: 'Halo Free Agents Looking for a Team',
  description: 'Halo players and part-teams signed up to the Halo Divisional Championship and waiting to be placed: solos, duos and trios looking for a 4v4 team in Europe.',
  path: '/free-agents',
})

const SIZE = ['', 'Solo', 'Duo', 'Trio', 'Full team']

export default async function FreeAgentsPage() {
  const { season, row } = await getSeasonContext()
  const [signups, agents] = await Promise.all([getOpenSignups(season), getFreeAgents()])
  const label = cleanSeasonLabel(row?.label, season)
  const groups = signups.filter(s => s.group_size < 4)
  const fullTeams = signups.filter(s => s.group_size === 4)

  return (
    <>
      <PageHeader
        eyebrow="Reserve"
        title="Free agents"
        lede={`Players who have signed up for ${label} and are waiting to be placed in a team. Recruitment happens on Discord: if you need a fourth, or a team, this is who is available.`}
        trail={[{ name: 'Free agents', href: '/free-agents' }]}
      />

      <div className="mb-8 flex flex-wrap gap-3">
        <Link href="/get-involved" className="btn btn-primary">Sign up as a free agent</Link>
        <a href={SITE.discord} target="_blank" rel="noopener noreferrer" className="btn btn-ghost">Talk to teams on Discord</a>
      </div>

      {groups.length === 0 && agents.length === 0 && fullTeams.length === 0 ? (
        <EmptyState title="Nobody is waiting for a team right now">
          Everyone who signed up has been placed. Add your name and the admins will find you a team, or pair you with other free agents.
        </EmptyState>
      ) : (
        <div className="space-y-10">
          {groups.length > 0 && (
            <section aria-labelledby="signups-title">
              <h2 id="signups-title" className="mb-3 font-display text-xl font-semibold text-ink">Signed up for {label}</h2>
              <Panel bodyClassName="overflow-x-auto">
                <table className="data-table text-sm">
                  <caption className="sr-only">Open signups for {label}</caption>
                  <thead>
                    <tr><th scope="col" className="text-left">Gamertags</th><th scope="col" className="text-left">Entered as</th><th scope="col" className="text-left">Signed up</th></tr>
                  </thead>
                  <tbody>
                    {groups.map(s => (
                      <tr key={s.id}>
                        <td className="font-semibold">{(s.gamertags || []).join(', ')}</td>
                        <td className="text-ink-dim">{SIZE[s.group_size]}</td>
                        <td className="whitespace-nowrap text-ink-dim">{formatDate(s.created_at)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </Panel>
            </section>
          )}

          {fullTeams.length > 0 && (
            <section aria-labelledby="teams-title">
              <h2 id="teams-title" className="mb-3 font-display text-xl font-semibold text-ink">Full teams waiting for a division</h2>
              <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                {fullTeams.map(s => (
                  <li key={s.id}>
                    <Panel small bodyClassName="px-5 py-4">
                      <div className="font-display text-base font-semibold text-ink">{s.team_name || 'Unnamed team'}</div>
                      <div className="mt-1 text-sm text-ink-dim">{(s.gamertags || []).join(' · ')}</div>
                    </Panel>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {agents.length > 0 && (
            <section aria-labelledby="agents-title">
              <h2 id="agents-title" className="mb-3 font-display text-xl font-semibold text-ink">Registered through Discord</h2>
              <Panel bodyClassName="overflow-x-auto">
                <table className="data-table text-sm">
                  <caption className="sr-only">Free agents registered through Discord</caption>
                  <thead>
                    <tr><th scope="col" className="text-left">Gamertag</th><th scope="col" className="text-left">Role</th><th scope="col" className="text-left">Notes</th><th scope="col" className="text-left">Registered</th></tr>
                  </thead>
                  <tbody>
                    {agents.map(a => (
                      <tr key={a.gamertag}>
                        <td className="font-semibold">{a.gamertag}</td>
                        <td className="text-ink-dim">{a.role || '–'}</td>
                        <td className="text-ink-dim">{a.notes || '–'}</td>
                        <td className="whitespace-nowrap text-ink-dim">{formatDate(a.registered_at)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </Panel>
            </section>
          )}
        </div>
      )}
    </>
  )
}
