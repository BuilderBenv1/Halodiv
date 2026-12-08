import { Suspense } from 'react'
import Breadcrumbs from './Breadcrumbs'
import SeasonSelect from './SeasonSelect'

export default function PageHeader({ eyebrow, title, lede, trail, seasonContext, children }) {
  return (
    <header className="mb-8">
      {trail && <Breadcrumbs trail={trail} />}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          {eyebrow && <div className="eyebrow mb-2">{eyebrow}</div>}
          <h1 className="font-display text-3xl font-bold leading-tight text-ink sm:text-4xl">{title}</h1>
        </div>
        {seasonContext && (
          <Suspense fallback={null}>
            <SeasonSelect
              seasons={seasonContext.seasons}
              season={seasonContext.season}
              currentSeason={seasonContext.currentSeason}
            />
          </Suspense>
        )}
      </div>
      {lede && <p className="mt-3 max-w-3xl text-base text-ink-dim">{lede}</p>}
      {children}
      <div className="rule-cap mt-5" />
    </header>
  )
}
