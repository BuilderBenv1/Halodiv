'use client'

import { useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import Panel from '../components/ui/Panel'

const field = 'w-full border border-edge bg-panel-raised px-3 py-2.5 text-sm text-ink placeholder:text-ink-dim focus:border-scan focus:outline-none'
const label = 'mb-1 block font-display text-xs font-semibold uppercase tracking-[0.1em] text-ink-dim'

function Choice({ name, value, current, onChange, children }) {
  const active = current === value
  return (
    <label className={`flex cursor-pointer items-center justify-center border px-3 py-2.5 text-center text-sm font-semibold ${active ? 'border-scan bg-scan/15 text-scan' : 'border-edge bg-panel-raised text-ink-dim hover:text-ink'}`}>
      <input type="radio" name={name} value={value} checked={active} onChange={() => onChange(value)} className="sr-only" />
      {children}
    </label>
  )
}

// `teams` is [{ name, division, rank }] for the current season, used to
// suggest names and to work out the higher seed when both are in a division.
export default function VetoStart({ teams }) {
  const router = useRouter()
  const [teamName, setTeamName] = useState('')
  const [opponentName, setOpponentName] = useState('')
  const [seatChoice, setSeatChoice] = useState(null)   // null = follow the standings
  const [bestOf, setBestOf] = useState(7)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)
  const [code, setCode] = useState('')

  const find = (name) => teams.find(t => t.name.toLowerCase() === name.trim().toLowerCase())
  const suggestion = useMemo(() => {
    const mine = find(teamName)
    const theirs = find(opponentName)
    if (!mine || !theirs || mine.division !== theirs.division || mine.rank === theirs.rank) return null
    return mine.rank < theirs.rank ? 'high' : 'low'
  }, [teamName, opponentName, teams])
  const seat = seatChoice || suggestion || 'high'

  const create = async (e) => {
    e.preventDefault()
    setError(null)
    setBusy(true)
    try {
      const res = await fetch('/api/veto', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ teamName, opponentName, seat, bestOf }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Could not create the room.')
      try { localStorage.setItem(`hdc-veto-${data.code}`, data.token) } catch {}
      router.push(`/veto/${data.code}`)
    } catch (err) {
      setError(err.message)
      setBusy(false)
    }
  }

  const join = (e) => {
    e.preventDefault()
    const clean = code.toUpperCase().replace(/[^A-Z0-9]/g, '')
    if (clean.length === 6) router.push(`/veto/${clean}`)
    else setError('Room codes are six letters and numbers.')
  }

  return (
    <div className="grid gap-6 xl:grid-cols-[1.4fr_1fr]">
      <Panel bodyClassName="px-6 py-6">
        <h2 className="font-display text-xl font-semibold text-ink">Create a room</h2>
        <form onSubmit={create} className="mt-4 space-y-4">
          <datalist id="veto-teams">{teams.map(t => <option key={t.name} value={t.name} />)}</datalist>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="veto-team" className={label}>Your team</label>
              <input id="veto-team" list="veto-teams" value={teamName} onChange={e => setTeamName(e.target.value)} maxLength={40} required className={field} placeholder="Team name" />
            </div>
            <div>
              <label htmlFor="veto-opponent" className={label}>Opponent</label>
              <input id="veto-opponent" list="veto-teams" value={opponentName} onChange={e => setOpponentName(e.target.value)} maxLength={40} className={field} placeholder="Team name" />
            </div>
          </div>

          <fieldset>
            <legend className={label}>Higher seed</legend>
            <div className="grid grid-cols-2 gap-2">
              <Choice name="seat" value="high" current={seat} onChange={setSeatChoice}>{teamName.trim() || 'Your team'}</Choice>
              <Choice name="seat" value="low" current={seat} onChange={setSeatChoice}>{opponentName.trim() || 'Opponent'}</Choice>
            </div>
            <p className="mt-1 text-xs text-ink-dim">
              {suggestion && !seatChoice
                ? 'Set from the current standings. Change it if that is wrong.'
                : 'The higher seed bans first and picks games 1, 3, 5 and 7.'}
            </p>
          </fieldset>

          <fieldset>
            <legend className={label}>Series length</legend>
            <div className="grid grid-cols-2 gap-2">
              <Choice name="bestOf" value={5} current={bestOf} onChange={setBestOf}>Best of 5</Choice>
              <Choice name="bestOf" value={7} current={bestOf} onChange={setBestOf}>Best of 7</Choice>
            </div>
          </fieldset>

          {error && <p role="alert" className="border border-banished/40 bg-banished/10 px-3 py-2 text-sm text-banished">{error}</p>}
          <button type="submit" disabled={busy} className="btn btn-primary disabled:opacity-50">{busy ? 'Creating…' : 'Create room'}</button>
        </form>
      </Panel>

      <Panel bodyClassName="px-6 py-6">
        <h2 className="font-display text-xl font-semibold text-ink">Join a room</h2>
        <p className="mt-2 text-sm text-ink-dim">If the other captain sent you a link, just open it. If they sent a code, enter it here.</p>
        <form onSubmit={join} className="mt-4 space-y-4">
          <div>
            <label htmlFor="veto-code" className={label}>Room code</label>
            <input id="veto-code" value={code} onChange={e => setCode(e.target.value)} maxLength={8} autoCapitalize="characters" autoComplete="off" className={`${field} num uppercase tracking-[0.3em]`} placeholder="ABC123" />
          </div>
          <button type="submit" className="btn btn-ghost">Open room</button>
        </form>
      </Panel>
    </div>
  )
}
