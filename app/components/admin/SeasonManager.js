'use client'

import { useState } from 'react'
import { supabase } from '../../../lib/supabase'

export default function SeasonManager({ seasons, onDataChange }) {
  const [form, setForm] = useState({ season: '', label: '', start_date: '', total_weeks: 5 })
  const [editing, setEditing] = useState(null) // season number being edited
  const [edit, setEdit] = useState({ label: '', start_date: '', total_weeks: 5 })
  const [error, setError] = useState(null)
  const [busy, setBusy] = useState(false)

  const create = async () => {
    setError(null)
    const seasonNum = Number(form.season)
    if (!seasonNum || !form.label.trim()) { setError('Season number and label are required'); return }
    setBusy(true)
    const { error } = await supabase.from('seasons').insert({
      season: seasonNum,
      label: form.label.trim(),
      start_date: form.start_date || null,
      total_weeks: Number(form.total_weeks) || 5,
      is_current: false,
    })
    setBusy(false)
    if (error) { setError(error.message); return }
    setForm({ season: '', label: '', start_date: '', total_weeks: 5 })
    onDataChange()
  }

  const startEdit = (s) => {
    setEditing(s.season)
    setEdit({
      label: s.label,
      start_date: s.start_date ? s.start_date.slice(0, 10) : '',
      total_weeks: s.total_weeks,
    })
  }

  const saveEdit = async (seasonNum) => {
    setError(null); setBusy(true)
    const { error } = await supabase.from('seasons').update({
      label: edit.label.trim(),
      start_date: edit.start_date || null,
      total_weeks: Number(edit.total_weeks) || 5,
    }).eq('season', seasonNum)
    setBusy(false)
    if (error) { setError(error.message); return }
    setEditing(null)
    onDataChange()
  }

  const setCurrent = async (seasonNum) => {
    setError(null); setBusy(true)
    const off = await supabase.from('seasons').update({ is_current: false }).neq('season', seasonNum)
    const on = await supabase.from('seasons').update({ is_current: true }).eq('season', seasonNum)
    setBusy(false)
    if (off.error || on.error) { setError((off.error || on.error).message); return }
    onDataChange()
  }

  const remove = async (seasonNum) => {
    if (!confirm(`Delete Season ${seasonNum}? Existing team/match data for it is NOT removed and will be orphaned in the selector.`)) return
    setError(null); setBusy(true)
    const { error } = await supabase.from('seasons').delete().eq('season', seasonNum)
    setBusy(false)
    if (error) { setError(error.message); return }
    onDataChange()
  }

  return (
    <div className="bg-gradient-to-b from-white/5 to-transparent rounded-xl border border-white/10 overflow-hidden">
      <div className="p-6 border-b border-white/10">
        <h3 className="text-lg font-bold">Seasons</h3>
        <p className="text-gray-500 text-sm">Create and edit seasons; set the current one</p>
      </div>
      <div className="p-6 space-y-4">
        {error && <div className="p-3 bg-red-500/20 text-red-400 rounded-lg text-sm">{error}</div>}

        <div className="space-y-2">
          {[...seasons].sort((a, b) => a.season - b.season).map(s => (
            <div key={s.season} className="bg-black/40 rounded-lg p-3">
              {editing === s.season ? (
                <div className="grid grid-cols-1 md:grid-cols-4 gap-2 items-center">
                  <input value={edit.label} onChange={e => setEdit({ ...edit, label: e.target.value })} className="px-2 py-1 bg-[#1a1a2e] border border-white/10 rounded text-sm" placeholder="Label" />
                  <input type="date" value={edit.start_date} onChange={e => setEdit({ ...edit, start_date: e.target.value })} className="px-2 py-1 bg-[#1a1a2e] border border-white/10 rounded text-sm" />
                  <input type="number" min="1" max="20" value={edit.total_weeks} onChange={e => setEdit({ ...edit, total_weeks: e.target.value })} className="px-2 py-1 bg-[#1a1a2e] border border-white/10 rounded text-sm" />
                  <div className="flex gap-2">
                    <button disabled={busy} onClick={() => saveEdit(s.season)} className="px-3 py-1 bg-green-500/20 text-green-400 rounded text-sm font-semibold">Save</button>
                    <button onClick={() => setEditing(null)} className="px-3 py-1 bg-white/10 rounded text-sm">Cancel</button>
                  </div>
                </div>
              ) : (
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <span className="font-mono text-xs text-gray-500">S{s.season}</span>
                    <span className="font-semibold">{s.label}</span>
                    {s.is_current && <span className="text-xs bg-cyan-500/20 text-cyan-400 px-2 py-0.5 rounded">current</span>}
                    <span className="text-xs text-gray-500">{s.total_weeks} wks{s.start_date ? ` • ${s.start_date.slice(0, 10)}` : ''}</span>
                  </div>
                  <div className="flex gap-2">
                    {!s.is_current && <button onClick={() => setCurrent(s.season)} className="px-3 py-1 bg-cyan-500/20 text-cyan-400 rounded text-sm">Set current</button>}
                    <button onClick={() => startEdit(s)} className="px-3 py-1 bg-white/10 rounded text-sm">Edit</button>
                    <button onClick={() => remove(s.season)} className="px-3 py-1 bg-red-500/20 text-red-400 rounded text-sm">Delete</button>
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>

        <div className="border-t border-white/10 pt-4 grid grid-cols-1 md:grid-cols-5 gap-2 items-center">
          <input type="number" value={form.season} onChange={e => setForm({ ...form, season: e.target.value })} className="px-2 py-2 bg-[#1a1a2e] border border-white/10 rounded text-sm" placeholder="Season #" />
          <input value={form.label} onChange={e => setForm({ ...form, label: e.target.value })} className="px-2 py-2 bg-[#1a1a2e] border border-white/10 rounded text-sm md:col-span-2" placeholder="Label (e.g. Season 4)" />
          <input type="date" value={form.start_date} onChange={e => setForm({ ...form, start_date: e.target.value })} className="px-2 py-2 bg-[#1a1a2e] border border-white/10 rounded text-sm" />
          <input type="number" min="1" max="20" value={form.total_weeks} onChange={e => setForm({ ...form, total_weeks: e.target.value })} className="px-2 py-2 bg-[#1a1a2e] border border-white/10 rounded text-sm" placeholder="Weeks" />
          <button disabled={busy} onClick={create} className="md:col-span-5 py-2 bg-gradient-to-r from-cyan-500 to-blue-600 rounded-lg font-bold disabled:opacity-50">Add Season</button>
        </div>
      </div>
    </div>
  )
}
