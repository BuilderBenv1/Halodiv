import Link from 'next/link'
import { notFound } from 'next/navigation'
import Panel from '../../components/ui/Panel'
import PageHeader from '../../components/ui/PageHeader'
import JsonLd from '../../components/ui/JsonLd'
import { ARTICLE_BODIES } from '../articles'
import { ARTICLES, SOURCES, LAST_REVIEWED, getArticle } from '../../../lib/halo-content'
import { getSeasonContext, getTeams } from '../../../lib/queries'
import { pageMeta } from '../../../lib/seo'
import { formatDate } from '../../../lib/format'
import { SITE, absoluteUrl } from '../../../lib/site'

export const revalidate = 60
export const dynamicParams = false

export function generateStaticParams() {
  return ARTICLES.map(a => ({ slug: a.slug }))
}

export function generateMetadata({ params }) {
  const article = getArticle(params.slug)
  if (!article) return {}
  return pageMeta({ title: article.title, description: article.description, path: `/halo/${article.slug}`, type: 'article' })
}

export default async function ArticlePage({ params }) {
  const article = getArticle(params.slug)
  const body = ARTICLE_BODIES[params.slug]
  if (!article || !body) notFound()

  const { season } = await getSeasonContext()
  const teams = await getTeams(season)
  const league = teams.length ? { teams: teams.length, divisions: new Set(teams.map(t => t.division)).size } : null
  const { Body, refs } = body
  const others = ARTICLES.filter(a => a.slug !== article.slug)

  return (
    <article>
      <PageHeader
        eyebrow="Intel"
        title={article.title}
        lede={article.description}
        trail={[{ name: 'Halo in 2027', href: '/halo' }, { name: article.short, href: `/halo/${article.slug}` }]}
      >
        <p className="mt-3 text-xs text-ink-dim">
          By the Halo Divisional Championship · Last reviewed <time dateTime={LAST_REVIEWED}>{formatDate(LAST_REVIEWED)}</time>
        </p>
      </PageHeader>

      <div className="grid gap-10 xl:grid-cols-[1fr_20rem]">
        <div>
          <div className="prose-hdc">
            <Body refs={refs} league={league} />
          </div>

          {refs.length > 0 && (
            <section aria-labelledby="sources-title" className="mt-10 max-w-[46rem]">
              <h2 id="sources-title" className="font-display text-lg font-semibold text-ink">Sources</h2>
              <ol className="mt-3 space-y-2 text-sm text-ink-dim">
                {refs.map((id, i) => (
                  <li key={id} id={`source-${i + 1}`} className="scroll-mt-24">
                    <span className="num mr-2 text-scan-dim">[{i + 1}]</span>
                    <a href={SOURCES[id].url} target="_blank" rel="noopener noreferrer" className="text-scan underline decoration-scan-dim underline-offset-2 hover:decoration-scan">{SOURCES[id].title}</a>
                    , {SOURCES[id].publisher}
                  </li>
                ))}
              </ol>
            </section>
          )}
        </div>

        <aside className="space-y-4">
          <Panel bodyClassName="px-5 py-5">
            <div className="eyebrow mb-2">Play in the league</div>
            <p className="text-sm text-ink-dim">The online league for European competitive Halo. Divisions by skill, one series a week, no money involved. Sign up alone or with a team.</p>
            <Link href="/get-involved" className="btn btn-primary mt-4">Join the league</Link>
          </Panel>
          <Panel bodyClassName="px-5 py-5">
            <div className="eyebrow mb-2">Keep reading</div>
            <ul className="space-y-3 text-sm">
              {others.map(a => (
                <li key={a.slug}><Link href={`/halo/${a.slug}`} className="font-semibold text-ink hover:text-scan">{a.title}</Link></li>
              ))}
            </ul>
          </Panel>
        </aside>
      </div>

      <JsonLd data={{
        '@context': 'https://schema.org',
        '@type': 'Article',
        headline: article.title,
        description: article.description,
        datePublished: article.published,
        dateModified: LAST_REVIEWED,
        inLanguage: 'en-GB',
        mainEntityOfPage: absoluteUrl(`/halo/${article.slug}`),
        author: { '@type': 'Organization', name: SITE.name, url: SITE.url },
        publisher: { '@id': `${SITE.url}/#organization` },
        image: absoluteUrl('/opengraph-image'),
        citation: refs.map(id => SOURCES[id].url),
      }} />
    </article>
  )
}
