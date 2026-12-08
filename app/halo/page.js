import Link from 'next/link'
import Panel from '../components/ui/Panel'
import PageHeader from '../components/ui/PageHeader'
import { ARTICLES, LAST_REVIEWED } from '../../lib/halo-content'
import { pageMeta } from '../../lib/seo'
import { formatDate } from '../../lib/format'

export const metadata = pageMeta({
  title: 'Halo in 2027: Competitive Scene and the Next Game',
  description: 'A sourced, dated summary of where Halo stands: what is left of competitive Halo after the official Halo Infinite seasons, what is confirmed about the next Halo game under Activision, and how to start playing.',
  path: '/halo',
})

export default function HaloHubPage() {
  return (
    <>
      <PageHeader
        eyebrow="Intel"
        title="Halo in 2027: the competitive scene and the next game"
        lede="Official Halo Infinite esports has wound down, the franchise has moved under Activision, and a new studio is building the next game. These pages separate what is confirmed from what is rumour, with sources."
        trail={[{ name: 'Halo in 2027', href: '/halo' }]}
      />
      <ul className="grid gap-4 md:grid-cols-2">
        {ARTICLES.map(a => (
          <li key={a.slug}>
            <Panel bodyClassName="flex h-full flex-col px-6 py-6">
              <h2 className="font-display text-xl font-semibold leading-snug text-ink">
                <Link href={`/halo/${a.slug}`} className="hover:text-scan">{a.title}</Link>
              </h2>
              <p className="mt-3 flex-1 text-sm text-ink-dim">{a.description}</p>
              <Link href={`/halo/${a.slug}`} className="mt-5 text-sm font-semibold text-scan hover:text-white">Read <span aria-hidden="true">→</span></Link>
            </Panel>
          </li>
        ))}
      </ul>
      <p className="mt-8 text-sm text-ink-dim">
        Last reviewed {formatDate(LAST_REVIEWED)}. Written by the Halo Divisional Championship, a fan-run league with no affiliation to Microsoft, Halo Studios or Activision.
      </p>
    </>
  )
}
