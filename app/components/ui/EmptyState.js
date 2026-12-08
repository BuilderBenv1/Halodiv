import Panel from './Panel'

export default function EmptyState({ title, children }) {
  return (
    <Panel bodyClassName="px-6 py-10 text-center">
      <p className="font-display text-lg font-semibold text-ink">{title}</p>
      {children && <div className="mx-auto mt-2 max-w-xl text-sm text-ink-dim">{children}</div>}
    </Panel>
  )
}
