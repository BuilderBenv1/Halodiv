'use client'

import { useState, useEffect } from 'react'
import { supabase } from '../../../lib/supabase'
import { divisionInfo, getTotalWeeks } from '../../../lib/constants'

export default function FixtureManager({ teams, season, seasons, getTeamName, onDataChange }) {
  const totalWeeks = getTotalWeeks(seasons, season)
  const weeks = Array.from({ length: totalWeeks }, (_, i) => i + 1)
  // Divisions exist wherever this season has teams — no fixed cap.
  const divisions = [...new Set(teams.map(t => t.division))].sort((a, b) => a - b)

  const [fixtures, setFixtures] = useState([])
  const [loading, setLoading] = useState(true)
  const [form, setForm] = useState({ division: 1, week: 1, team1_id: '', team2_id: '', scheduled_date: '' })
  const [editingId, setEditingId] = useState(null)
  const [edit, setEdit] = useState({ week: 1, scheduled_date: '', status: 'scheduled' })
  const [error, setError] = useState(null)
  const [busy, setBusy] = useState(false)

  useEffect(() => { fetchFixtures() }, [season])

  const fetchFixtures = async () => {
    setLoading(true)
    const { data } = await supabase.from('fixtures').select('*').eq('season', season).order('division').order('week')
    setFixtures(data || [])
    setLoading(false)
  }

  const divTeams = teams.filter(t => t.division === Number(form.division))

  const friendly = (msg) => (/duplicate key|unique/i.test(msg) ? 'That fixture already exists for this division/week.' : msg)

  const create = async () => {
    setError(null)
    if (!form.team1_id || !form.team2_id || form.team1_id === form.team2_id) { setError('Pick two different teams'); return }
    setBusy(true)
    const { error } = await supabase.from('fixtures').insert({
      season,
      division: Number(form.division),
      week: Number(form.week),
      team1_id: form.team1_id,
      team2_id: form.team2_id,
      scheduled_date: form.scheduled_date || null,
      status: 'scheduled',
    })
    setBusy(false)
    if (error) { setError(friendly(error.message)); return }
    setForm({ ...form, team1_id: '', team2_id: '', scheduled_date: '' })
    fetchFixtures()
    onDataChange()
  }

  const startEdit = (f) => {
    setEditingId(f.id)
    setEdit({ week: f.week, scheduled_date: f.scheduled_date || '', status: f.status })
  }

  const saveEdit = async (id) => {
    setError(null); setBusy(true)
    const { error } = await supabase.from('fixtures').update({
      week: Number(edit.week),
      scheduled_date: edit.scheduled_date || null,
      status: edit.status,
    }).eq('id', id)
    setBusy(false)
    if (error) { setError(friendly(error.message)); return }
    setEditingId(null)
    fetchFixtures()
    onDataChange()
  }

  const remove = async (id) => {
    if (!confirm('Delete this fixture?')) return
    setBusy(true)
    const { error } = await supabase.from('fixtures').delete().eq('id', id)
    setBusy(false)
    if (error) { setError(error.message); return }
    fetchFixtures()
    onDataChange()
  }

  return (
    <div className="bg-gradient-to-b from-white/5 to-transparent rounded-xl border border-white/10 overflow-hidden">
      <div className="p-6 border-b border-white/10">
        <h3 className="text-lg font-bold">Fixtures</h3>
        <p className="text-gray-500 text-sm">Schedule and edit fixtures for this season</p>
      </div>
      <div className="p-6 space-y-4">
        {error && <div className="p-3 bg-red-500/20 text-red-400 rounded-lg text-sm">{error}</div>}

        <div className="space-y-2 max-h-96 overflow-y-auto">
          {loading ? <p className="text-gray-500 text-center py-2 text-sm">Loading…</p>
            : fixtures.length === 0 ? <p className="text-gray-500 text-center py-2 text-sm">No fixtures yet.</p>
            : fixtures.map(f => (
              <div key={f.id} className="bg-black/40 rounded-lg p-3">
                {editingId === f.id ? (
                  <div className="grid grid-cols-1 md:grid-cols-4 gap-2 items-center">
                    <select value={edit.week} onChange={e => setEdit({ ...edit, week: Number(e.target.value) })} className="px-2 py-1 bg-[#1a1a2e] border border-white/10 rounded text-sm">
                      {weeks.map(w => <option key={w} value={w}>Week {w}</option>)}
                    </select>
                    <input type="date" value={edit.scheduled_date ? edit.scheduled_date.slice(0, 10) : ''} onChange={e => setEdit({ ...edit, scheduled_date: e.target.value })} className="px-2 py-1 bg-[#1a1a2e] border border-white/10 rounded text-sm" />
                    <select value={edit.status} onChange={e => setEdit({ ...edit, status: e.target.value })} className="px-2 py-1 bg-[#1a1a2e] border border-white/10 rounded text-sm">
                      {['scheduled', 'completed', 'cancelled'].map(s => <option key={s} value={s}>{s}</option>)}
                    </select>
                    <div className="flex gap-2">
                      <button disabled={busy} onClick={() => saveEdit(f.id)} className="px-3 py-1 bg-green-500/20 text-green-400 rounded text-sm font-semibold">Save</button>
                      <button onClick={() => setEditingId(null)} className="px-3 py-1 bg-white/10 rounded text-sm">Cancel</button>
                    </div>
                  </div>
                ) : (
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-3 text-sm">
                      <span className="font-mono text-xs text-gray-500">D{f.division} W{f.week}</span>
                      <span className="font-semibold">{getTeamName(f.team1_id)}</span>
                      <span className="text-gray-500">vs</span>
                      <span className="font-semibold">{getTeamName(f.team2_id)}</span>
                      {f.scheduled_date && <span className="text-xs text-gray-500">{f.scheduled_date.slice(0, 10)}</span>}
                      <span className="text-xs text-gray-500">[{f.status}]</span>
                    </div>
                    <div className="flex gap-2">
                      <button onClick={() => startEdit(f)} className="px-3 py-1 bg-white/10 rounded text-sm">Edit</button>
                      <button onClick={() => remove(f.id)} className="px-3 py-1 bg-red-500/20 text-red-400 rounded text-sm">Delete</button>
                    </div>
                  </div>
                )}
              </div>
            ))}
        </div>

        <div className="border-t border-white/10 pt-4 grid grid-cols-1 md:grid-cols-5 gap-2 items-center">
          <select value={form.division} onChange={e => setForm({ ...form, division: Number(e.target.value), team1_id: '', team2_id: '' })} className="px-2 py-2 bg-[#1a1a2e] border border-white/10 rounded text-sm">
            {divisions.map(d => <option key={d} value={d}>{divisionInfo[d]?.name || `Division ${d}`}</option>)}
          </select>
          <select value={form.week} onChange={e => setForm({ ...form, week: Number(e.target.value) })} className="px-2 py-2 bg-[#1a1a2e] border border-white/10 rounded text-sm">
            {weeks.map(w => <option key={w} value={w}>Week {w}</option>)}
          </select>
          <select value={form.team1_id} onChange={e => setForm({ ...form, team1_id: e.target.value })} className="px-2 py-2 bg-[#1a1a2e] border border-white/10 rounded text-sm">
            <option value="">Team 1…</option>
            {divTeams.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
          </select>
          <select value={form.team2_id} onChange={e => setForm({ ...form, team2_id: e.target.value })} className="px-2 py-2 bg-[#1a1a2e] border border-white/10 rounded text-sm">
            <option value="">Team 2…</option>
            {divTeams.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
          </select>
          <input type="date" value={form.scheduled_date} onChange={e => setForm({ ...form, scheduled_date: e.target.value })} className="px-2 py-2 bg-[#1a1a2e] border border-white/10 rounded text-sm" />
          <button disabled={busy} onClick={create} className="md:col-span-5 py-2 bg-gradient-to-r from-cyan-500 to-blue-600 rounded-lg font-bold disabled:opacity-50">Add Fixture</button>
        </div>
      </div>
    </div>
  )
}
