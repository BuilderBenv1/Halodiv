'use client'

import Link from 'next/link'
import { useEffect, useState } from 'react'
import { usePathname } from 'next/navigation'
import NavLinks, { isActive } from './NavLinks'

// Below the lg breakpoint: a drawer opened from the header, plus a bottom bar
// with the primary destinations.
export default function MobileNav({ items, toolItems, bottomItems }) {
  const [open, setOpen] = useState(false)
  const pathname = usePathname()

  useEffect(() => { setOpen(false) }, [pathname])
  useEffect(() => {
    if (!open) return
    const onKey = (e) => { if (e.key === 'Escape') setOpen(false) }
    document.addEventListener('keydown', onKey)
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = ''
    }
  }, [open])

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-expanded={open}
        aria-controls="mobile-drawer"
        className="flex h-10 items-center gap-2 border border-edge bg-panel px-3 font-display text-xs font-semibold uppercase tracking-[0.1em] text-ink lg:hidden"
      >
        <svg aria-hidden="true" width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5"><path d="M1 3.5h14M1 8h14M1 12.5h14" /></svg>
        Menu
      </button>

      {open && (
        <div className="fixed inset-0 z-[60] lg:hidden">
          <button type="button" aria-label="Close menu" onClick={() => setOpen(false)} className="absolute inset-0 bg-black/70" />
          <div id="mobile-drawer" role="dialog" aria-modal="true" aria-label="Site navigation" className="absolute inset-y-0 left-0 flex w-72 max-w-[85vw] flex-col overflow-y-auto border-r border-edge bg-void py-4">
            <div className="mb-2 flex items-center justify-between px-4">
              <span className="eyebrow">Navigate</span>
              <button type="button" onClick={() => setOpen(false)} className="px-2 py-1 text-sm text-ink-dim hover:text-ink">Close</button>
            </div>
            <nav aria-label="Primary">
              <NavLinks items={items} onNavigate={() => setOpen(false)} />
            </nav>
            <div className="mt-4 px-4"><div className="eyebrow mb-1 text-ink-dim">Team tools</div></div>
            <nav aria-label="Team tools">
              <NavLinks items={toolItems} onNavigate={() => setOpen(false)} />
            </nav>
          </div>
        </div>
      )}

      <nav aria-label="Quick links" className="fixed inset-x-0 bottom-0 z-50 border-t border-edge bg-void lg:hidden">
        <ul className="grid grid-cols-5">
          {bottomItems.map(item => {
            const active = isActive(pathname, item.href)
            return (
              <li key={item.href}>
                <Link
                  href={item.href}
                  aria-current={active ? 'page' : undefined}
                  className={`block px-1 py-3 text-center font-display text-[0.7rem] font-semibold uppercase tracking-[0.06em] ${active ? 'text-scan' : 'text-ink-dim'}`}
                >
                  {item.short || item.label}
                </Link>
              </li>
            )
          })}
        </ul>
      </nav>
    </>
  )
}
