'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'

export function isActive(pathname, href) {
  if (href === '/') return pathname === '/'
  return pathname === href || pathname.startsWith(`${href}/`)
}

export default function NavLinks({ items, onNavigate, className = '' }) {
  const pathname = usePathname()
  return (
    <ul className={className}>
      {items.map(item => {
        const active = isActive(pathname, item.href)
        return (
          <li key={item.href}>
            <Link
              href={item.href}
              onClick={onNavigate}
              aria-current={active ? 'page' : undefined}
              className={`flex items-center gap-3 border-l-2 px-4 py-2.5 font-display text-sm font-semibold uppercase tracking-[0.08em] transition-colors duration-150
                ${active ? 'glow border-scan bg-scan/10 text-scan' : 'border-transparent text-ink-dim hover:border-scan-dim hover:text-ink'}`}
            >
              {item.label}
            </Link>
          </li>
        )
      })}
    </ul>
  )
}
