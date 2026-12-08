import Panel from './Panel'

export default function StatTile({ label, value, note, warm = false }) {
  return (
    <Panel small bodyClassName="px-4 py-4">
      <div className={`num text-3xl font-semibold leading-none ${warm ? 'text-spartan' : 'text-ink'}`}>{value}</div>
      <div className="mt-2 font-display text-xs font-semibold uppercase tracking-[0.1em] text-ink-dim">{label}</div>
      {note && <div className="mt-1 text-xs text-ink-dim">{note}</div>}
    </Panel>
  )
}
