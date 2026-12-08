// Recent results as small W/L marks, oldest on the left.
export default function Form({ results }) {
  if (!results || results.length === 0) return <span className="text-ink-dim">–</span>
  return (
    <span className="inline-flex gap-1" aria-label={`Recent results: ${results.map(r => (r === 'W' ? 'win' : r === 'L' ? 'loss' : 'draw')).join(', ')}`}>
      {results.map((r, i) => (
        <span
          key={i}
          aria-hidden="true"
          className={`num inline-flex h-5 w-5 items-center justify-center text-[0.65rem] font-semibold ${r === 'W' ? 'bg-mjolnir/20 text-mjolnir' : r === 'L' ? 'bg-banished/20 text-banished' : 'bg-edge text-ink-dim'}`}
        >
          {r}
        </span>
      ))}
    </span>
  )
}
