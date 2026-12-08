import Link from 'next/link'
import JsonLd from './JsonLd'
import { absoluteUrl } from '../../../lib/site'

// `trail` is [{ name, href }]; the last entry is the current page.
export default function Breadcrumbs({ trail }) {
  const items = [{ name: 'Overview', href: '/' }, ...trail]
  return (
    <nav aria-label="Breadcrumb" className="mb-4 text-xs text-ink-dim">
      <ol className="flex flex-wrap items-center gap-x-2 gap-y-1">
        {items.map((item, i) => (
          <li key={item.href} className="flex items-center gap-2">
            {i > 0 && <span aria-hidden="true" className="text-scan-dim">/</span>}
            {i === items.length - 1
              ? <span aria-current="page" className="text-ink">{item.name}</span>
              : <Link href={item.href} className="hover:text-scan">{item.name}</Link>}
          </li>
        ))}
      </ol>
      <JsonLd data={{
        '@context': 'https://schema.org',
        '@type': 'BreadcrumbList',
        itemListElement: items.map((item, i) => ({
          '@type': 'ListItem', position: i + 1, name: item.name, item: absoluteUrl(item.href),
        })),
      }} />
    </nav>
  )
}
