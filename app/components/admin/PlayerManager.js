'use client'

import { useState } from 'react'
import { supabase } from '../../../lib/supabase'

// Escape SQL LIKE/ILIKE wildcards so a typed gamertag matches literally
// (underscores are common in gamertags). PostgREST ilike uses backslash escaping.
const likeEscape = (s) => s.replace(/[\\%_]/g, (c) => '\\' + c)

export default function PlayerManager({ teams, onDataChange }) {
  const [oldName, setOldName] = useState('')
  const [newName, setNewName] = useState('')
  const [renameMsg, setRenameMsg] = useState(null)
  const [renameErr, setRenameErr] = useState(null)
  const [busy, setBusy] = useState(false)

  const [fromTeam, setFromTeam] = useState('')
  const [gamertag, setGamertag] = useState('')
  const [toTeam, setToTeam] = useState('')
  const [moveMsg, setMoveMsg] = useState(null)
  const [moveErr, setMoveErr] = useState(null)

  const fromRoster = teams.find(t => t.id === fromTeam)?.players || []

  const renamePlayer = async () => {
    setRenameErr(null); setRenameMsg(null)
    const oldN = oldName.trim(), newN = newName.trim()
    if (!oldN || !newN) { setRenameErr('Both names are required'); return }
    if (oldN.toLowerCase() === newN.toLowerCase()) { setRenameErr('Names are the same'); return }
    if (!confirm(`Rename "${oldN}" to "${newN}" everywhere (all seasons)?`)) return
    setBusy(true)
    try {
      // 1. player_stats (returns affected rows so we can count)
      const stats = await supabase.from('player_stats').update({ player_gamertag: newN }).ilike('player_gamertag', likeEscape(oldN)).select('id')
      if (stats.error) throw stats.error

      // 2. players table
      const pl = await supabase.from('players').update({ gamertag: newN }).ilike('gamertag', likeEscape(oldN)).select('id')
      if (pl.error) throw pl.error

      // 3. teams.players JSONB across ALL seasons (client-side replace)
      const all = await supabase.from('teams').select('id, players')
      if (all.error) throw all.error
      let teamsTouched = 0
      for (const t of all.data) {
        const roster = Array.isArray(t.players) ? t.players : []
        if (!roster.some(g => g.toLowerCase() === oldN.toLowerCase())) continue
        const next = roster.map(g => (g.toLowerCase() === oldN.toLowerCase() ? newN : g))
        const upd = await supabase.from('teams').update({ players: next }).eq('id', t.id)
        if (upd.error) throw upd.error
        teamsTouched++
      }

      setRenameMsg(`Renamed: ${stats.data.length} stat rows, ${pl.data.length} player rows, ${teamsTouched} rosters.`)
      setOldName(''); setNewName('')
      onDataChange()
    } catch (e) {
      setRenameErr(e.message)
    }
    setBusy(false)
  }

  const movePlayer = async () => {
    setMoveErr(null); setMoveMsg(null)
    if (!fromTeam || !toTeam || !gamertag || fromTeam === toTeam) { setMoveErr('Pick a player, a source team, and a different destination'); return }
    setBusy(true)
    try {
      const from = teams.find(t => t.id === fromTeam)
      const to = teams.find(t => t.id === toTeam)
      const fromNext = (from.players || []).filter(g => g.toLowerCase() !== gamertag.toLowerCase())
      const toNext = [...(to.players || [])]
      if (!toNext.some(g => g.toLowerCase() === gamertag.toLowerCase())) toNext.push(gamertag)

      const u1 = await supabase.from('teams').update({ players: fromNext }).eq('id', fromTeam)
      if (u1.error) throw u1.error
      const u2 = await supabase.from('teams').update({ players: toNext }).eq('id', toTeam)
      if (u2.error) throw u2.error

      setMoveMsg(`Moved ${gamertag} → ${to.name}.`)
      setGamertag('')
      onDataChange()
    } catch (e) {
      setMoveErr(e.message)
    }
    setBusy(false)
  }

  return (
    <div className="bg-gradient-to-b from-white/5 to-transparent rounded-xl border border-white/10 overflow-hidden">
      <div className="p-6 border-b border-white/10">
        <h3 className="text-lg font-bold">Players</h3>
        <p className="text-gray-500 text-sm">Rename a gamertag everywhere, or move a player between teams</p>
      </div>
      <div className="p-6 space-y-6">
        {/* Rename */}
        <div className="space-y-2">
          <div className="text-sm font-semibold text-gray-300">Rename gamertag (global, all seasons)</div>
          {renameErr && <div className="p-3 bg-red-500/20 text-red-400 rounded-lg text-sm">{renameErr}</div>}
          {renameMsg && <div className="p-3 bg-green-500/20 text-green-400 rounded-lg text-sm">{renameMsg}</div>}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-2 items-center">
            <input value={oldName} onChange={e => setOldName(e.target.value)} className="px-2 py-2 bg-[#1a1a2e] border border-white/10 rounded text-sm" placeholder="Old gamertag" />
            <input value={newName} onChange={e => setNewName(e.target.value)} className="px-2 py-2 bg-[#1a1a2e] border border-white/10 rounded text-sm" placeholder="New gamertag" />
            <button disabled={busy} onClick={renamePlayer} className="py-2 bg-gradient-to-r from-cyan-500 to-blue-600 rounded-lg font-bold disabled:opacity-50">Rename</button>
          </div>
        </div>

        {/* Move */}
        <div className="space-y-2 border-t border-white/10 pt-4">
          <div className="text-sm font-semibold text-gray-300">Move player between teams (this season)</div>
          {moveErr && <div className="p-3 bg-red-500/20 text-red-400 rounded-lg text-sm">{moveErr}</div>}
          {moveMsg && <div className="p-3 bg-green-500/20 text-green-400 rounded-lg text-sm">{moveMsg}</div>}
          <div className="grid grid-cols-1 md:grid-cols-4 gap-2 items-center">
            <select value={fromTeam} onChange={e => { setFromTeam(e.target.value); setGamertag('') }} className="px-2 py-2 bg-[#1a1a2e] border border-white/10 rounded text-sm">
              <option value="">From team…</option>
              {teams.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
            </select>
            <select value={gamertag} onChange={e => setGamertag(e.target.value)} className="px-2 py-2 bg-[#1a1a2e] border border-white/10 rounded text-sm">
              <option value="">Player…</option>
              {fromRoster.map(g => <option key={g} value={g}>{g}</option>)}
            </select>
            <select value={toTeam} onChange={e => setToTeam(e.target.value)} className="px-2 py-2 bg-[#1a1a2e] border border-white/10 rounded text-sm">
              <option value="">To team…</option>
              {teams.filter(t => t.id !== fromTeam).map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
            </select>
            <button disabled={busy} onClick={movePlayer} className="py-2 bg-gradient-to-r from-cyan-500 to-blue-600 rounded-lg font-bold disabled:opacity-50">Move</button>
          </div>
        </div>
      </div>
    </div>
  )
}
