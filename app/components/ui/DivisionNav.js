import { divisionInfo } from '../../../lib/constants'

// Jump links to each division's section on the page. Plain anchors, so every
// division's table is in the HTML and nothing depends on JavaScript.
export default function DivisionNav({ divisions }) {
  if (divisions.length < 2) return null
  return (
    <nav aria-label="Divisions" className="mb-6 flex flex-wrap gap-2">
      {divisions.map(d => (
        <a
          key={d}
          href={`#division-${d}`}
          className="flex items-center gap-2 border border-edge bg-panel px-3 py-2 font-display text-xs font-semibold uppercase tracking-[0.08em] text-ink-dim hover:border-scan-dim hover:text-ink"
        >
          <span className="h-2 w-2 rounded-full" style={{ backgroundColor: divisionInfo[d]?.color || '#4A90A4' }} />
          {divisionInfo[d]?.name || `Division ${d}`}
        </a>
      ))}
    </nav>
  )
}

export function divisionName(d) {
  return divisionInfo[d]?.name || `Division ${d}`
}

export function DivisionDot({ division }) {
  return <span aria-hidden="true" className="inline-block h-2.5 w-2.5 rounded-full" style={{ backgroundColor: divisionInfo[division]?.color || '#4A90A4' }} />
}
