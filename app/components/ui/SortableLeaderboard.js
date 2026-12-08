'use client'

import { useState } from 'react'
import Link from 'next/link'
import { slugify } from '../../../lib/slug'

const COLUMNS = [
  { key: 'games_played', label: 'Games', title: 'Games played' },
  { key: 'total_kills', label: 'K', title: 'Kills' },
  { key: 'total_deaths', label: 'D', title: 'Deaths', lowerIsBetter: true },
  { key: 'total_assists', label: 'A', title: 'Assists' },
  { key: 'overall_kd', label: 'K/D', title: 'Kill/death ratio', digits: 2 },
  { key: 'avg_kills_per_game', label: 'Avg K', title: 'Average kills per game', digits: 1 },
  { key: 'total_damage', label: 'Dmg', title: 'Damage dealt' },
  { key: 'total_damage_taken', label: 'Taken', title: 'Damage taken', lowerIsBetter: true },
  { key: 'damage_diff', label: '+/-', title: 'Damage difference', signed: true },
  { key: 'overall_accuracy', label: 'Acc %', title: 'Accuracy', digits: 1 },
]

function cell(col, value) {
  if (value === null || value === undefined) return '–'
  const n = Number(value)
  if (col.digits !== undefined) return n.toFixed(col.digits)
  const text = n.toLocaleString('en-GB')
  return col.signed && n > 0 ? `+${text}` : text
}

// Rendered on the server in the default order (K/D), then sortable in the
// browser by clicking a column heading.
export default function SortableLeaderboard({ rows, caption, teamQuery = '' }) {
  const [sortBy, setSortBy] = useState('overall_kd')
  const col = COLUMNS.find(c => c.key === sortBy)
  const sorted = [...rows].sort((a, b) => {
    const diff = (Number(b[sortBy]) || 0) - (Number(a[sortBy]) || 0)
    return col?.lowerIsBetter ? -diff : diff
  })

  return (
    <div className="overflow-x-auto">
      <table className="data-table text-sm">
        <caption className="sr-only">{caption}</caption>
        <thead>
          <tr>
            <th scope="col" className="w-10 text-left">#</th>
            <th scope="col" className="text-left">Player</th>
            <th scope="col" className="text-left">Team</th>
            {COLUMNS.map(c => (
              <th key={c.key} scope="col" className="text-center" aria-sort={sortBy === c.key ? (c.lowerIsBetter ? 'ascending' : 'descending') : 'none'}>
                <button
                  type="button"
                  onClick={() => setSortBy(c.key)}
                  title={`Sort by ${c.title.toLowerCase()}`}
                  className={`font-display text-[0.7rem] font-semibold uppercase tracking-[0.1em] hover:text-scan ${sortBy === c.key ? 'text-scan' : ''}`}
                >
                  {c.label}{sortBy === c.key ? (c.lowerIsBetter ? ' ▲' : ' ▼') : ''}
                </button>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {sorted.map((p, i) => (
            <tr key={`${p.player_gamertag}-${p.team_name}`}>
              <td className={`num font-semibold ${i === 0 ? 'text-spartan' : 'text-ink-dim'}`}>{i + 1}</td>
              <td className="whitespace-nowrap font-semibold">{p.player_gamertag}</td>
              <td className="whitespace-nowrap">
                {p.team_name
                  ? <Link href={`/teams/${slugify(p.team_name)}${teamQuery}`} className="text-ink-dim hover:text-scan">{p.team_name}</Link>
                  : null}
              </td>
              {COLUMNS.map(c => (
                <td
                  key={c.key}
                  className={`num text-center ${sortBy === c.key ? 'text-ink' : 'text-ink-dim'} ${c.signed ? (Number(p[c.key]) > 0 ? '!text-mjolnir' : Number(p[c.key]) < 0 ? '!text-banished' : '') : ''}`}
                >
                  {cell(c, p[c.key])}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
