'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { CONTENT_GROUPS, PLACEHOLDERS } from '../../../lib/content-slots'

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b)

function FaqEditor({ value, onChange }) {
  const update = (i, field, text) => onChange(value.map((item, n) => (n === i ? { ...item, [field]: text } : item)))
  const move = (i, by) => {
    const next = [...value]
    const [item] = next.splice(i, 1)
    next.splice(i + by, 0, item)
    onChange(next)
  }
  return (
    <div className="space-y-3">
      {value.map((item, i) => (
        <div key={i} className="rounded-lg border border-white/10 bg-black/30 p-3 space-y-2">
          <div className="flex items-center gap-2">
            <span className="text-xs text-gray-500 w-6">{i + 1}.</span>
            <input
              value={item.q}
              onChange={e => update(i, 'q', e.target.value)}
              placeholder="Question"
              aria-label={`Question ${i + 1}`}
              className="flex-1 px-3 py-2 bg-[#1a1a2e] border border-white/10 rounded text-sm focus:border-cyan-500/50 focus:outline-none"
            />
            <button type="button" onClick={() => move(i, -1)} disabled={i === 0} className="px-2 py-1 text-xs bg-white/10 rounded disabled:opacity-30" aria-label="Move up">↑</button>
            <button type="button" onClick={() => move(i, 1)} disabled={i === value.length - 1} className="px-2 py-1 text-xs bg-white/10 rounded disabled:opacity-30" aria-label="Move down">↓</button>
            <button type="button" onClick={() => onChange(value.filter((_, n) => n !== i))} className="px-2 py-1 text-xs bg-red-500/20 text-red-300 rounded">Remove</button>
          </div>
          <textarea
            value={item.a}
            onChange={e => update(i, 'a', e.target.value)}
            placeholder="Answer"
            aria-label={`Answer ${i + 1}`}
            rows={3}
            className="w-full px-3 py-2 bg-[#1a1a2e] border border-white/10 rounded text-sm focus:border-cyan-500/50 focus:outline-none"
          />
        </div>
      ))}
      <button type="button" onClick={() => onChange([...value, { q: '', a: '' }])} className="px-3 py-2 text-sm bg-white/10 hover:bg-white/20 rounded-lg">
        Add a question
      </button>
    </div>
  )
}

// Admin editor for the public pages' text. Each group saves on its own.
export default function ContentManager() {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [loaded, setLoaded] = useState(false)
  const [ready, setReady] = useState(false)
  const [setupMessage, setSetupMessage] = useState(null)
  const [saved, setSaved] = useState({})      // what is stored now
  const [draft, setDraft] = useState({})      // what is in the boxes
  const [busy, setBusy] = useState(null)
  const [notice, setNotice] = useState({})

  const current = (slot, source) => (source[slot.key] !== undefined ? source[slot.key] : slot.default)

  useEffect(() => {
    if (!open || loaded) return
    fetch('/api/admin/content')
      .then(r => r.json())
      .then(data => {
        setReady(!!data.ready)
        setSetupMessage(data.ready ? null : data.error || 'Text editing is not available.')
        setSaved(data.values || {})
        setDraft(data.values || {})
        setLoaded(true)
      })
      .catch(() => { setSetupMessage('Could not load the saved text.'); setLoaded(true) })
  }, [open, loaded])

  const saveGroup = async (group) => {
    setBusy(group.id)
    setNotice(n => ({ ...n, [group.id]: null }))
    const values = {}
    for (const slot of group.slots) {
      const value = current(slot, draft)
      // Back to the default means there is nothing to store.
      values[slot.key] = same(value, slot.default) ? null : value
    }
    try {
      const res = await fetch('/api/admin/content', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ values }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Could not save.')
      const next = { ...saved }
      for (const [key, value] of Object.entries(values)) {
        if (value === null) delete next[key]
        else next[key] = value
      }
      setSaved(next)
      setDraft(d => {
        const copy = { ...d }
        for (const [key, value] of Object.entries(values)) if (value === null) delete copy[key]
        return copy
      })
      setNotice(n => ({ ...n, [group.id]: { ok: true, text: 'Saved. The live pages update within a few seconds.' } }))
      router.refresh()
    } catch (err) {
      setNotice(n => ({ ...n, [group.id]: { ok: false, text: err.message } }))
    }
    setBusy(null)
  }

  return (
    <div className="bg-gradient-to-b from-white/5 to-transparent rounded-xl border border-white/10 overflow-hidden">
      <button type="button" onClick={() => setOpen(o => !o)} aria-expanded={open} className="w-full p-6 flex items-center justify-between text-left">
        <div>
          <h3 className="text-lg font-bold">Site text</h3>
          <p className="text-gray-500 text-sm">Edit the wording on the public pages, the questions and answers, and the announcement bar</p>
        </div>
        <span className="text-gray-500">{open ? '▼' : '▶'}</span>
      </button>

      {open && (
        <div className="p-6 pt-0 space-y-6">
          {!loaded && <p className="text-gray-500 text-sm">Loading…</p>}

          {loaded && setupMessage && (
            <div className="p-3 bg-yellow-500/10 border border-yellow-500/30 text-yellow-300 rounded-lg text-sm">{setupMessage}</div>
          )}

          {loaded && ready && (
            <>
              <p className="text-xs text-gray-500">
                These placeholders are replaced with live league numbers wherever you use them:{' '}
                {PLACEHOLDERS.map(p => `{${p}}`).join('  ')}
              </p>
              {CONTENT_GROUPS.map(group => {
                const dirty = group.slots.some(slot => !same(current(slot, draft), current(slot, saved)))
                const message = notice[group.id]
                return (
                  <section key={group.id} className="bg-black/30 rounded-lg p-4 space-y-4">
                    <h4 className="font-semibold text-cyan-400">{group.title}</h4>
                    {group.slots.map(slot => {
                      const value = current(slot, draft)
                      const changed = !same(value, slot.default)
                      const id = `content-${slot.key}`
                      return (
                        <div key={slot.key}>
                          <div className="flex items-center justify-between gap-3 mb-1">
                            <label htmlFor={id} className="block text-sm font-semibold text-gray-300">{slot.label}</label>
                            {changed && (
                              <button type="button" onClick={() => setDraft(d => ({ ...d, [slot.key]: slot.default }))} className="text-xs text-gray-400 hover:text-white underline">
                                Put back the original
                              </button>
                            )}
                          </div>
                          {slot.hint && <p className="text-xs text-gray-500 mb-1">{slot.hint}</p>}
                          {slot.type === 'faq' ? (
                            <FaqEditor value={value} onChange={v => setDraft(d => ({ ...d, [slot.key]: v }))} />
                          ) : slot.multiline ? (
                            <textarea
                              id={id}
                              value={value}
                              onChange={e => setDraft(d => ({ ...d, [slot.key]: e.target.value }))}
                              rows={Math.min(10, Math.max(3, Math.ceil(String(value).length / 90) + String(value).split('\n').length - 1))}
                              className="w-full px-3 py-2 bg-[#1a1a2e] border border-white/10 rounded text-sm focus:border-cyan-500/50 focus:outline-none"
                            />
                          ) : (
                            <input
                              id={id}
                              value={value}
                              onChange={e => setDraft(d => ({ ...d, [slot.key]: e.target.value }))}
                              className="w-full px-3 py-2 bg-[#1a1a2e] border border-white/10 rounded text-sm focus:border-cyan-500/50 focus:outline-none"
                            />
                          )}
                        </div>
                      )
                    })}
                    <div className="flex flex-wrap items-center gap-3">
                      <button
                        type="button"
                        onClick={() => saveGroup(group)}
                        disabled={!dirty || busy === group.id}
                        className="px-5 py-2 bg-gradient-to-r from-cyan-500 to-blue-600 rounded-lg font-semibold text-sm disabled:opacity-40"
                      >
                        {busy === group.id ? 'Saving…' : `Save ${group.title.toLowerCase()}`}
                      </button>
                      {dirty && !message && <span className="text-xs text-yellow-300">Unsaved changes</span>}
                      {message && <span role="status" className={`text-sm ${message.ok ? 'text-green-400' : 'text-red-400'}`}>{message.text}</span>}
                    </div>
                  </section>
                )
              })}
            </>
          )}
        </div>
      )}
    </div>
  )
}
