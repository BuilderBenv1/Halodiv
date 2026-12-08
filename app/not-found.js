import Link from 'next/link'
import Panel from './components/ui/Panel'

export const metadata = { title: 'Page not found', robots: { index: false } }

export default function NotFound() {
  return (
    <Panel bodyClassName="px-6 py-14 text-center">
      <div className="eyebrow mb-2">404</div>
      <h1 className="font-display text-3xl font-bold text-ink">That page is not here</h1>
      <p className="mx-auto mt-3 max-w-md text-sm text-ink-dim">
        The link may be old, or the team or match may have been removed. The standings and fixtures are the best places to pick the trail back up.
      </p>
      <div className="mt-6 flex flex-wrap justify-center gap-3">
        <Link href="/standings" className="btn btn-primary">Standings</Link>
        <Link href="/fixtures" className="btn btn-ghost">Fixtures and results</Link>
      </div>
    </Panel>
  )
}
