import Link from 'next/link'

// One series: team, score, team. Used on the overview, fixtures and team pages.
export default function ScoreLine({ team1, team2, score1, score2, href, meta }) {
  const played = score1 !== null && score1 !== undefined
  const win1 = played && score1 > score2
  const win2 = played && score2 > score1
  const body = (
    <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3 px-4 py-3">
      <span className={`min-w-0 break-words text-right font-semibold leading-tight ${win1 ? 'text-ink' : 'text-ink-dim'}`}>{team1}</span>
      {played ? (
        <span className="num bg-void px-3 py-1 text-sm font-semibold">
          <span className={win1 ? 'text-mjolnir' : 'text-ink-dim'}>{score1}</span>
          <span className="mx-1.5 text-scan-dim">-</span>
          <span className={win2 ? 'text-mjolnir' : 'text-ink-dim'}>{score2}</span>
        </span>
      ) : (
        <span className="px-3 font-display text-xs uppercase tracking-[0.1em] text-ink-dim">vs</span>
      )}
      <span className={`min-w-0 break-words font-semibold leading-tight ${win2 ? 'text-ink' : 'text-ink-dim'}`}>{team2}</span>
    </div>
  )
  return (
    <li className="border-t border-edge first:border-t-0">
      {href ? <Link href={href} className="block hover:bg-scan/5">{body}</Link> : body}
      {meta && <div className="-mt-2 pb-2 text-center text-xs text-ink-dim">{meta}</div>}
    </li>
  )
}
