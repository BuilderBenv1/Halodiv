'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import Panel from '../../components/ui/Panel'
import { banOptions, pickOptions, isSlayerGame, seatForGame, seriesText, SLAYER, MAX_PLAYS_PER_MAP } from '../../../lib/veto'

const SEAT_LABEL = { high: 'Higher seed', low: 'Lower seed' }

function useCopy() {
  const [copied, setCopied] = useState(null)
  const copy = async (id, text) => {
    try {
      await navigator.clipboard.writeText(text)
      setCopied(id)
      setTimeout(() => setCopied(null), 2000)
    } catch {
      setCopied(`${id}-failed`)
    }
  }
  return [copied, copy]
}

export default function VetoRoom({ code }) {
  const [room, setRoom] = useState(null)
  const [loadError, setLoadError] = useState(null)
  const [actionError, setActionError] = useState(null)
  const [busy, setBusy] = useState(false)
  const [selectedMap, setSelectedMap] = useState(null)
  const [selectedMode, setSelectedMode] = useState(null)
  const [joinName, setJoinName] = useState('')
  const [copied, copy] = useCopy()
  const tokenRef = useRef('')

  const headers = () => ({ 'Content-Type': 'application/json', ...(tokenRef.current ? { 'x-veto-token': tokenRef.current } : {}) })

  const load = useCallback(async () => {
    try {
      const res = await fetch(`/api/veto/${code}`, { headers: headers(), cache: 'no-store' })
      const data = await res.json()
      if (!res.ok) { setLoadError(data.error || 'Could not load this room.'); return }
      setLoadError(null)
      setRoom(prev => (prev && prev.version === data.version && prev.you === data.you ? prev : data))
    } catch {
      // A dropped request is not worth an error: the next poll retries.
    }
  }, [code])

  useEffect(() => {
    try { tokenRef.current = localStorage.getItem(`hdc-veto-${code}`) || '' } catch {}
    load()
  }, [code, load])

  // Poll while the veto is live. Stops once it is finished.
  const done = room?.step?.type === 'done'
  useEffect(() => {
    if (done || loadError) return
    const id = setInterval(() => { if (!document.hidden) load() }, 2000)
    return () => clearInterval(id)
  }, [done, loadError, load])

  // A new turn clears any half-made selection.
  useEffect(() => { setSelectedMap(null); setSelectedMode(null); setActionError(null) }, [room?.version])

  const send = async (body) => {
    setBusy(true)
    setActionError(null)
    try {
      const res = await fetch(`/api/veto/${code}`, { method: 'POST', headers: headers(), body: JSON.stringify(body) })
      const data = await res.json()
      if (!res.ok) { setActionError(data.error || 'That did not work.'); await load(); return }
      if (data.token) {
        tokenRef.current = data.token
        try { localStorage.setItem(`hdc-veto-${code}`, data.token) } catch {}
      }
      setRoom(data)
    } catch {
      setActionError('Could not reach the server. Try again.')
    } finally {
      setBusy(false)
    }
  }

  if (loadError) {
    return (
      <Panel bodyClassName="px-6 py-10 text-center">
        <p className="font-display text-lg font-semibold text-ink">{loadError}</p>
        <Link href="/veto" className="btn btn-ghost mt-5">Back to map veto</Link>
      </Panel>
    )
  }
  if (!room) return <p className="py-10 text-center font-display text-sm uppercase tracking-[0.12em] text-scan">Loading room…</p>

  const { state, step, you } = room
  const name = (seat) => state.teams[seat]?.name || state.expected?.[seat] || SEAT_LABEL[seat]
  const myTurn = !!you && step.seat === you && (step.type === 'ban' || step.type === 'pick')
  const bans = step.type === 'ban' ? banOptions(state) : []
  const picks = step.type === 'pick' ? pickOptions(state) : []
  const slayerGame = step.type === 'pick' && isSlayerGame(step.game)
  const inviteUrl = typeof window !== 'undefined' ? `${window.location.origin}/veto/${code}` : ''
  const guestSeat = state.hostSeat === 'high' ? 'low' : 'high'
  const canJoin = !you && !state.teams[guestSeat]
  const selectedOption = picks.find(o => o.map === selectedMap)
  const modeToSend = slayerGame ? SLAYER : selectedMode
  const ready = step.type === 'ban' ? !!selectedMap : !!selectedMap && !!modeToSend

  let status
  if (step.type === 'waiting') status = you ? 'Waiting for the other captain to join.' : 'Waiting for both captains.'
  else if (step.type === 'done') status = 'Veto complete.'
  else if (step.type === 'ban') status = myTurn ? 'Your turn: ban one map.' : `${name(step.seat)} is banning a map.`
  else status = myTurn
    ? `Your turn: pick game ${step.game}${slayerGame ? ' (Slayer)' : ' and its mode'}.`
    : `${name(step.seat)} is picking game ${step.game}.`

  const games = Array.from({ length: state.bestOf }, (_, i) => i + 1)

  return (
    <div className="space-y-6">
      {/* Scoreboard-style header */}
      <Panel accent bodyClassName="px-6 py-6">
        <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-4">
          {['high', 'low'].map((seat, i) => (
            <div key={seat} className={`${i === 0 ? 'order-1 text-right' : 'order-3'} min-w-0`}>
              <div className="font-display text-xs font-semibold uppercase tracking-[0.1em] text-ink-dim">{SEAT_LABEL[seat]}{you === seat ? ' · you' : ''}</div>
              <div className={`break-words font-display text-xl font-bold sm:text-2xl ${state.teams[seat] ? 'text-ink' : 'text-ink-dim'}`}>{name(seat)}</div>
              {!state.teams[seat] && <div className="text-xs text-ink-dim">not joined yet</div>}
            </div>
          ))}
          <div className="order-2 text-center">
            <div className="num text-sm text-scan-dim">Bo{state.bestOf}</div>
            <div className="font-display text-xs uppercase tracking-[0.1em] text-ink-dim">Room {code}</div>
          </div>
        </div>
        <p role="status" aria-live="polite" className={`mt-5 text-center font-display text-sm font-semibold uppercase tracking-[0.08em] ${myTurn ? 'text-spartan' : step.type === 'done' ? 'text-mjolnir' : 'text-ink-dim'}`}>
          {status}
        </p>
        {!you && !canJoin && step.type !== 'done' && <p className="mt-1 text-center text-xs text-ink-dim">You are watching. Only the two captains can ban and pick.</p>}
      </Panel>

      {/* Invite */}
      {you && step.type === 'waiting' && (
        <Panel bodyClassName="px-6 py-5">
          <h2 className="font-display text-lg font-semibold text-ink">Send this link to the other captain</h2>
          <div className="mt-3 flex flex-wrap items-center gap-3">
            <code className="num min-w-0 flex-1 break-all border border-edge bg-void px-3 py-2 text-sm text-ink">{inviteUrl}</code>
            <button type="button" onClick={() => copy('invite', inviteUrl)} className="btn btn-primary">{copied === 'invite' ? 'Copied' : 'Copy invite link'}</button>
          </div>
          {copied === 'invite-failed' && <p className="mt-2 text-xs text-banished">Could not copy. Select the link and copy it by hand.</p>}
          <p className="mt-3 text-sm text-ink-dim">Or give them the room code <span className="num text-ink">{code}</span>. The first person to join takes the other seat; anyone after that can only watch.</p>
        </Panel>
      )}

      {/* Join */}
      {canJoin && (
        <Panel bodyClassName="px-6 py-5">
          <h2 className="font-display text-lg font-semibold text-ink">Join as the other captain</h2>
          <p className="mt-1 text-sm text-ink-dim">{name(state.hostSeat)} set this room up. Join to take the {SEAT_LABEL[guestSeat].toLowerCase()} seat, or just watch.</p>
          <form onSubmit={(e) => { e.preventDefault(); send({ action: 'join', teamName: joinName || state.expected?.[guestSeat] || '' }) }} className="mt-4 flex flex-wrap items-end gap-3">
            <div className="min-w-0 flex-1">
              <label htmlFor="veto-join-name" className="mb-1 block font-display text-xs font-semibold uppercase tracking-[0.1em] text-ink-dim">Your team</label>
              <input
                id="veto-join-name"
                value={joinName || state.expected?.[guestSeat] || ''}
                onChange={e => setJoinName(e.target.value)}
                maxLength={40}
                required
                className="w-full border border-edge bg-panel-raised px-3 py-2.5 text-sm text-ink focus:border-scan focus:outline-none"
                placeholder="Team name"
              />
            </div>
            <button type="submit" disabled={busy} className="btn btn-primary disabled:opacity-50">{busy ? 'Joining…' : 'Join room'}</button>
          </form>
          {actionError && <p role="alert" className="mt-3 text-sm text-banished">{actionError}</p>}
        </Panel>
      )}

      <div className="grid gap-6 xl:grid-cols-[1.5fr_1fr]">
        {/* Map pool */}
        <section aria-labelledby="veto-pool">
          <h2 id="veto-pool" className="mb-3 font-display text-lg font-semibold text-ink">Map pool</h2>
          <ul className="grid gap-3 sm:grid-cols-2">
            {state.pool.map(entry => {
              const ban = state.bans.find(b => b.map === entry.map)
              const played = state.picks.filter(p => p.map === entry.map)
              const option = picks.find(o => o.map === entry.map)
              const selectable = myTurn && (step.type === 'ban' ? bans.includes(entry.map) : !!option)
              const selected = selectedMap === entry.map
              const dim = !!ban || (step.type === 'pick' && !option) || (step.type === 'ban' && !bans.includes(entry.map))
              const body = (
                <>
                  <div className="flex items-start justify-between gap-2">
                    <span className={`font-display text-base font-semibold ${ban ? 'text-ink-dim line-through' : 'text-ink'}`}>{entry.map}</span>
                    {ban
                      ? <span className="shrink-0 font-display text-[0.65rem] font-semibold uppercase tracking-[0.1em] text-banished">Banned</span>
                      : played.length > 0 && <span className="num shrink-0 text-xs text-scan">{played.length}/{MAX_PLAYS_PER_MAP} played</span>}
                  </div>
                  <div className="mt-1 text-xs text-ink-dim">
                    {ban ? `by ${name(ban.seat)}` : entry.modes.map(mode => (
                      <span key={mode} className={`mr-2 inline-block ${played.some(p => p.mode === mode) ? 'line-through opacity-60' : ''}`}>{mode}</span>
                    ))}
                  </div>
                </>
              )
              return (
                <li key={entry.map}>
                  {selectable ? (
                    <button
                      type="button"
                      aria-pressed={selected}
                      onClick={() => { setSelectedMap(selected ? null : entry.map); setSelectedMode(null) }}
                      className={`block w-full border px-4 py-3 text-left transition-colors duration-150 ${selected ? 'border-scan bg-scan/15' : 'border-edge bg-panel hover:border-scan-dim'}`}
                    >
                      {body}
                    </button>
                  ) : (
                    <div className={`border border-edge bg-panel px-4 py-3 ${dim ? 'opacity-50' : ''}`}>{body}</div>
                  )}
                </li>
              )
            })}
          </ul>

          {myTurn && (
            <Panel className="mt-4" bodyClassName="px-5 py-4">
              {!selectedMap && <p className="text-sm text-ink-dim">{step.type === 'ban' ? 'Select the map you want to ban.' : `Select a map for game ${step.game}.`}</p>}
              {selectedMap && step.type === 'pick' && !slayerGame && selectedOption && (
                <fieldset>
                  <legend className="mb-2 font-display text-xs font-semibold uppercase tracking-[0.1em] text-ink-dim">Mode for {selectedMap}</legend>
                  <div className="flex flex-wrap gap-2">
                    {selectedOption.modes.map(mode => (
                      <button
                        key={mode}
                        type="button"
                        aria-pressed={selectedMode === mode}
                        onClick={() => setSelectedMode(mode)}
                        className={`border px-3 py-2 text-sm font-semibold ${selectedMode === mode ? 'border-scan bg-scan/15 text-scan' : 'border-edge bg-panel-raised text-ink-dim hover:text-ink'}`}
                      >
                        {mode}
                      </button>
                    ))}
                  </div>
                </fieldset>
              )}
              {selectedMap && (
                <div className="mt-4 flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    disabled={!ready || busy}
                    onClick={() => send(step.type === 'ban' ? { action: 'ban', map: selectedMap } : { action: 'pick', map: selectedMap, mode: modeToSend })}
                    className="btn btn-primary disabled:opacity-40"
                  >
                    {busy ? 'Sending…' : step.type === 'ban' ? `Ban ${selectedMap}` : ready ? `Pick ${modeToSend} on ${selectedMap}` : 'Choose a mode'}
                  </button>
                  <span className="text-xs text-ink-dim">This cannot be undone.</span>
                </div>
              )}
              {actionError && <p role="alert" className="mt-3 text-sm text-banished">{actionError}</p>}
            </Panel>
          )}
        </section>

        {/* Series */}
        <section aria-labelledby="veto-series">
          <h2 id="veto-series" className="mb-3 font-display text-lg font-semibold text-ink">Series</h2>
          <Panel bodyClassName="py-1">
            <ol>
              {games.map(game => {
                const pick = state.picks.find(p => p.game === game)
                const seat = seatForGame(game)
                const current = step.type === 'pick' && step.game === game
                return (
                  <li key={game} className={`flex items-center gap-3 border-t border-edge px-4 py-3 first:border-t-0 ${current ? 'bg-spartan/10' : ''}`}>
                    <span className="num w-6 text-sm text-scan-dim">{game}</span>
                    <div className="min-w-0 flex-1">
                      {pick ? (
                        <div className="font-semibold text-ink">{pick.mode} <span className="font-normal text-ink-dim">on</span> {pick.map}</div>
                      ) : (
                        <div className="text-ink-dim">{isSlayerGame(game) ? 'Slayer' : 'Objective'} · {current ? 'picking now' : 'to be picked'}</div>
                      )}
                      <div className="truncate text-xs text-ink-dim">{name(seat)}&rsquo;s pick</div>
                    </div>
                  </li>
                )
              })}
            </ol>
          </Panel>

          {state.bans.length > 0 && (
            <p className="mt-3 text-sm text-ink-dim">Bans: {state.bans.map(b => `${b.map} (${name(b.seat)})`).join(', ')}</p>
          )}

          {step.type === 'done' && (
            <div className="mt-4 flex flex-wrap items-center gap-3">
              <button type="button" onClick={() => copy('series', seriesText(state))} className="btn btn-primary">{copied === 'series' ? 'Copied' : 'Copy series for Discord'}</button>
              <button type="button" onClick={() => copy('link', inviteUrl)} className="btn btn-ghost">{copied === 'link' ? 'Copied' : 'Copy link'}</button>
            </div>
          )}
        </section>
      </div>
    </div>
  )
}
