'use client'

import { useState } from 'react'
import { supabase } from '../../../lib/supabase'
import { divisionInfo } from '../../../lib/constants'

const rosterToText = (players) => (Array.isArray(players) ? players.join('\n') : '')
const textToRoster = (text) => text.split(/[\n,]/).map(s => s.trim()).filter(Boolean)
const divLabel = (d) => divisionInfo[d]?.name || `Division ${d}`

export default function TeamManager({ teams, season, onDataChange }) {
  const [filterDiv, setFilterDiv] = useState(1)
  const [form, setForm] = useState({ name: '', division: 1, roster: '' })
  const [editingId, setEditingId] = useState(null)
  const [edit, setEdit] = useState({ name: '', division: 1, roster: '' })
  const [error, setError] = useState(null)
  const [busy, setBusy] = useState(false)

  // Divisions are whatever this season's teams use, plus one empty slot so a
  // new division can be opened just by assigning a team to it. No fixed cap.
  const existingDivisions = [...new Set(teams.map(t => t.division))].sort((a, b) => a - b)
  const nextDivision = (existingDivisions.length ? Math.max(...existingDivisions) : 0) + 1
  const filterOptions = existingDivisions.length ? existingDivisions : [1]
  const assignOptions = [...existingDivisions, nextDivision]
  const shownDiv = filterOptions.includes(filterDiv) ? filterDiv : filterOptions[0]

  const shown = teams.filter(t => t.division === shownDiv)

  const create = async () => {
    setError(null)
    if (!form.name.trim()) { setError('Team name is required'); return }
    setBusy(true)
    const { error } = await supabase.from('teams').insert({
      name: form.name.trim(),
      division: Number(form.division),
      players: textToRoster(form.roster),
      season,
    })
    setBusy(false)
    if (error) { setError(error.message); return }
    setForm({ name: '', division: filterDiv, roster: '' })
    onDataChange()
  }

  const startEdit = (t) => {
    setEditingId(t.id)
    setEdit({ name: t.name, division: t.division, roster: rosterToText(t.players) })
  }

  const saveEdit = async (id) => {
    setError(null); setBusy(true)
    const { error } = await supabase.from('teams').update({
      name: edit.name.trim(),
      division: Number(edit.division),
      players: textToRoster(edit.roster),
    }).eq('id', id)
    setBusy(false)
    if (error) { setError(error.message); return }
    setEditingId(null)
    onDataChange()
  }

  const remove = async (id, name) => {
    if (!confirm(`Delete team "${name}"? This fails if the team has matches/fixtures/stats (history is protected).`)) return
    setError(null); setBusy(true)
    const { error } = await supabase.from('teams').delete().eq('id', id)
    setBusy(false)
    if (error) { setError(`Could not delete (likely has results): ${error.message}`); return }
    onDataChange()
  }

  return (
    <div className="bg-gradient-to-b from-white/5 to-transparent rounded-xl border border-white/10 overflow-hidden">
      <div className="p-6 border-b border-white/10 flex items-center justify-between">
        <div>
          <h3 className="text-lg font-bold">Teams</h3>
          <p className="text-gray-500 text-sm">Create and edit teams for this season</p>
        </div>
        <select value={shownDiv} onChange={e => setFilterDiv(Number(e.target.value))} className="px-3 py-2 bg-[#1a1a2e] border border-white/10 rounded-lg text-white text-sm">
          {filterOptions.map(d => <option key={d} value={d}>{divLabel(d)}</option>)}
        </select>
      </div>
      <div className="p-6 space-y-4">
        {error && <div className="p-3 bg-red-500/20 text-red-400 rounded-lg text-sm">{error}</div>}

        <div className="space-y-2">
          {shown.length === 0 && <p className="text-gray-500 text-sm text-center py-2">No teams in this division yet.</p>}
          {shown.map(t => (
            <div key={t.id} className="bg-black/40 rounded-lg p-3">
              {editingId === t.id ? (
                <div className="space-y-2">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                    <input value={edit.name} onChange={e => setEdit({ ...edit, name: e.target.value })} className="px-2 py-1 bg-[#1a1a2e] border border-white/10 rounded text-sm" placeholder="Team name" />
                    <select value={edit.division} onChange={e => setEdit({ ...edit, division: Number(e.target.value) })} className="px-2 py-1 bg-[#1a1a2e] border border-white/10 rounded text-sm">
                      {assignOptions.map(d => <option key={d} value={d}>{d === nextDivision ? `${divLabel(d)} (new)` : divLabel(d)}</option>)}
                    </select>
                  </div>
                  <textarea value={edit.roster} onChange={e => setEdit({ ...edit, roster: e.target.value })} rows={4} className="w-full px-2 py-1 bg-[#1a1a2e] border border-white/10 rounded text-sm font-mono" placeholder="One gamertag per line" />
                  <div className="flex gap-2">
                    <button disabled={busy} onClick={() => saveEdit(t.id)} className="px-3 py-1 bg-green-500/20 text-green-400 rounded text-sm font-semibold">Save</button>
                    <button onClick={() => setEditingId(null)} className="px-3 py-1 bg-white/10 rounded text-sm">Cancel</button>
                  </div>
                </div>
              ) : (
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <div className="font-semibold">{t.name}</div>
                    <div className="text-xs text-gray-500">{(t.players || []).length} players</div>
                  </div>
                  <div className="flex gap-2">
                    <button onClick={() => startEdit(t)} className="px-3 py-1 bg-white/10 rounded text-sm">Edit</button>
                    <button onClick={() => remove(t.id, t.name)} className="px-3 py-1 bg-red-500/20 text-red-400 rounded text-sm">Delete</button>
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>

        <div className="border-t border-white/10 pt-4 space-y-2">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
            <input value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} className="px-2 py-2 bg-[#1a1a2e] border border-white/10 rounded text-sm" placeholder="New team name" />
            <select value={form.division} onChange={e => setForm({ ...form, division: Number(e.target.value) })} className="px-2 py-2 bg-[#1a1a2e] border border-white/10 rounded text-sm">
              {assignOptions.map(d => <option key={d} value={d}>{d === nextDivision ? `${divLabel(d)} (new)` : divLabel(d)}</option>)}
            </select>
          </div>
          <textarea value={form.roster} onChange={e => setForm({ ...form, roster: e.target.value })} rows={3} className="w-full px-2 py-2 bg-[#1a1a2e] border border-white/10 rounded text-sm font-mono" placeholder="Roster — one gamertag per line" />
          <button disabled={busy} onClick={create} className="w-full py-2 bg-gradient-to-r from-cyan-500 to-blue-600 rounded-lg font-bold disabled:opacity-50">Add Team</button>
        </div>
      </div>
    </div>
  )
}
