'use client'

import { usePathname, useRouter, useSearchParams } from 'next/navigation'

// Switches the season a page shows by pushing ?season=N. The current season
// has no parameter, so its URL stays clean.
export default function SeasonSelect({ seasons, season, currentSeason }) {
  const router = useRouter()
  const pathname = usePathname()
  const params = useSearchParams()

  const onChange = (e) => {
    const next = Number(e.target.value)
    const qs = new URLSearchParams(params.toString())
    if (next === currentSeason) qs.delete('season')
    else qs.set('season', String(next))
    const str = qs.toString()
    router.push(str ? `${pathname}?${str}` : pathname)
  }

  return (
    <label className="flex items-center gap-2 text-sm text-ink-dim">
      <span className="font-display text-xs font-semibold uppercase tracking-[0.1em]">Season</span>
      <select
        value={season}
        onChange={onChange}
        className="border border-edge bg-panel-raised px-3 py-2 text-sm text-ink focus:border-scan focus:outline-none"
      >
        {seasons.map(s => (
          <option key={s.season} value={s.season}>{s.label}</option>
        ))}
      </select>
    </label>
  )
}
