import Link from 'next/link'

// Eyebrow label + heading + capped rule. `as` sets the heading level so each
// page keeps a sensible outline.
export default function SectionLabel({ eyebrow, title, as: Tag = 'h2', href, linkLabel, id, children }) {
  return (
    <div className="mb-5">
      <div className="flex items-end justify-between gap-4">
        <div>
          {eyebrow && <div className="eyebrow mb-1">{eyebrow}</div>}
          <Tag id={id} className="font-display text-xl font-semibold text-ink sm:text-2xl">{title}</Tag>
        </div>
        {href && (
          <Link href={href} className="shrink-0 font-display text-xs font-semibold uppercase tracking-[0.1em] text-scan hover:text-white">
            {linkLabel || 'View all'} <span aria-hidden="true">→</span>
          </Link>
        )}
      </div>
      {children && <p className="mt-2 max-w-3xl text-sm text-ink-dim">{children}</p>}
      <div className="rule-cap mt-3" />
    </div>
  )
}
