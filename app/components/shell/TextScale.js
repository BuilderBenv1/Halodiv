'use client'

import { useEffect, useState } from 'react'

const SCALES = [
  { id: 'S', value: '0.9', label: 'Small text' },
  { id: 'M', value: '1', label: 'Medium text' },
  { id: 'L', value: '1.1', label: 'Large text' },
]
const KEY = 'hdc-text-scale'

// Inline script for <head>: applies the stored scale before first paint.
export const textScaleScript = `try{var s=localStorage.getItem('${KEY}');if(s==='0.9'||s==='1.1')document.documentElement.style.setProperty('--hdc-text-scale',s)}catch(e){}`

export default function TextScale() {
  const [value, setValue] = useState('1')

  useEffect(() => {
    try {
      const stored = localStorage.getItem(KEY)
      if (SCALES.some(s => s.value === stored)) setValue(stored)
    } catch {}
  }, [])

  const apply = (next) => {
    setValue(next)
    document.documentElement.style.setProperty('--hdc-text-scale', next)
    try { localStorage.setItem(KEY, next) } catch {}
  }

  return (
    <div role="group" aria-label="Text size" className="hidden items-center border border-edge sm:flex">
      {SCALES.map(s => (
        <button
          key={s.id}
          type="button"
          onClick={() => apply(s.value)}
          aria-pressed={value === s.value}
          aria-label={s.label}
          className={`h-8 w-8 font-display text-xs font-semibold ${value === s.value ? 'bg-scan/15 text-scan' : 'text-ink-dim hover:text-ink'}`}
        >
          {s.id}
        </button>
      ))}
    </div>
  )
}
