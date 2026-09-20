'use client'

import { useState, useEffect } from 'react'
import { supabase } from '../../../lib/supabase'

const SIZE_LABELS = { 4: 'Full teams', 3: 'Trios', 2: 'Duos', 1: 'Solo players' }

export default function SignupManager() {
  const [signups, setSignups] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [busy, setBusy] = useState(false)

  const load = async () => {
    const { data, error } = await supabase
      .from('signups')
      .select('*')
      .order('created_at', { ascending: false })
    if (error) setError(error.message)
    else setSignups(data || [])
    setLoading(false)
  }

  useEffect(() => { load() }, [])

  const setStatus = async (id, status) => {
    setError(null); setBusy(true)
    const { error } = await supabase.from('signups').update({ status }).eq('id', id)
    setBusy(false)
    if (error) { setError(error.message); return }
    load()
  }

  const remove = async (s) => {
    if (!confirm(`Delete the signup for ${(s.gamertags || []).join(', ')}?`)) return
    setError(null); setBusy(true)
    const { error } = await supabase.from('signups').delete().eq('id', s.id)
    setBusy(false)
    if (error) { setError(error.message); return }
    load()
  }

  const unplaced = signups.filter(s => s.status === 'new').reduce((n, s) => n + s.group_size, 0)

  return (
    <div className="bg-gradient-to-b from-white/5 to-transparent rounded-xl border border-white/10 overflow-hidden">
      <div className="p-6 border-b border-white/10">
        <h3 className="text-lg font-bold">Signups</h3>
        <p className="text-gray-500 text-sm">
          {loading
            ? 'Loading signups…'
            : `${signups.length} signup${signups.length === 1 ? '' : 's'} • ${unplaced} player${unplaced === 1 ? '' : 's'} awaiting placement`}
        </p>
      </div>
      <div className="p-6 space-y-6">
        {error && <div className="p-3 bg-red-500/20 text-red-400 rounded-lg text-sm">{error}</div>}
        {!loading && signups.length === 0 && (
          <p className="text-gray-500 text-sm">No signups yet. The form lives on the Get Involved page.</p>
        )}

        {[4, 3, 2, 1].map(size => {
          const group = signups.filter(s => s.group_size === size)
          if (group.length === 0) return null
          return (
            <div key={size} className="space-y-2">
              <h4 className="text-sm font-semibold text-gray-400">{SIZE_LABELS[size]} ({group.length})</h4>
              {group.map(s => (
                <div key={s.id} className="bg-black/40 rounded-lg p-3 flex flex-wrap items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      {s.team_name && <span className="font-semibold text-cyan-400">{s.team_name}</span>}
                      <span className="font-semibold">{(s.gamertags || []).join(', ')}</span>
                      {s.status === 'placed'
                        ? <span className="text-xs bg-green-500/20 text-green-400 px-2 py-0.5 rounded">placed</span>
                        : <span className="text-xs bg-yellow-500/20 text-yellow-400 px-2 py-0.5 rounded">new</span>}
                    </div>
                    <div className="text-xs text-gray-500 mt-1">
                      {s.season ? `Season ${s.season} • ` : ''}{s.created_at ? new Date(s.created_at).toLocaleDateString() : ''}
                    </div>
                  </div>
                  <div className="flex gap-2">
                    {s.status === 'new'
                      ? <button disabled={busy} onClick={() => setStatus(s.id, 'placed')} className="px-3 py-1 bg-green-500/20 text-green-400 rounded text-sm">Mark placed</button>
                      : <button disabled={busy} onClick={() => setStatus(s.id, 'new')} className="px-3 py-1 bg-white/10 rounded text-sm">Mark new</button>}
                    <button disabled={busy} onClick={() => remove(s)} className="px-3 py-1 bg-red-500/20 text-red-400 rounded text-sm">Delete</button>
                  </div>
                </div>
              ))}
            </div>
          )
        })}
      </div>
    </div>
  )
}
