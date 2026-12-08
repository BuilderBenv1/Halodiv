'use client'

import { useEffect, useState } from 'react'

// Renders nothing until mounted, so server and client HTML always match.
export default function Countdown({ to, className = '' }) {
  const [now, setNow] = useState(null)
  useEffect(() => {
    setNow(Date.now())
    const id = setInterval(() => setNow(Date.now()), 30000)
    return () => clearInterval(id)
  }, [])
  if (now === null) return null
  const ms = new Date(to).getTime() - now
  if (!(ms > 0)) return null
  const d = Math.floor(ms / 86400000)
  const h = Math.floor((ms % 86400000) / 3600000)
  const m = Math.floor((ms % 3600000) / 60000)
  return <span className={`num ${className}`}>{d > 0 ? `${d}d ${h}h` : `${h}h ${m}m`}</span>
}
