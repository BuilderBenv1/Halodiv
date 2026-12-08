import './globals.css'
import AppShell from './components/shell/AppShell'
import JsonLd from './components/ui/JsonLd'
import { textScaleScript } from './components/shell/TextScale'
import { SITE, absoluteUrl } from '../lib/site'
import { getSeasonContext } from '../lib/queries'
import { getLeagueContent } from '../lib/content'

export const revalidate = 60

// Search Console ownership tag. Public by design; the env var only exists so
// it can be swapped without a code change.
const verification = {
  google: process.env.GOOGLE_SITE_VERIFICATION || 'RnUXSlGwLLlIHEHl_3JdkTW30KeB9_cYtK0hNe5XyO4',
}
if (process.env.BING_SITE_VERIFICATION) verification.other = { 'msvalidate.01': process.env.BING_SITE_VERIFICATION }

export const metadata = {
  metadataBase: new URL(SITE.url),
  title: {
    default: `${SITE.name} | Online European Halo League`,
    template: `%s | ${SITE.name}`,
  },
  description: SITE.description,
  applicationName: SITE.name,
  alternates: { canonical: '/' },
  openGraph: {
    type: 'website',
    siteName: SITE.name,
    locale: 'en_GB',
    url: SITE.url,
    title: `${SITE.name} | Online European Halo League`,
    description: SITE.description,
  },
  twitter: { card: 'summary_large_image' },
  robots: { index: true, follow: true, googleBot: { index: true, follow: true, 'max-image-preview': 'large', 'max-snippet': -1 } },
  verification,
}

export const viewport = { themeColor: '#0A0E12', colorScheme: 'dark' }

export default async function RootLayout({ children }) {
  const [{ row }, c] = await Promise.all([getSeasonContext(), getLeagueContent()])
  const seasonLabel = row?.label ? row.label.replace(/\s*\(.*\)\s*$/, '') : null

  return (
    <html lang="en-GB">
      <head>
        <script dangerouslySetInnerHTML={{ __html: textScaleScript }} />
      </head>
      <body className="font-sans antialiased">
        <AppShell
          seasonLabel={row?.is_current ? seasonLabel : null}
          announcement={c('site.announcement')}
          announcementLink={c('site.announcementLink')}
          footerText={c('site.footer')}
        >
          {children}
        </AppShell>
        <JsonLd data={{
          '@context': 'https://schema.org',
          '@graph': [
            {
              '@type': 'SportsOrganization',
              '@id': `${SITE.url}/#organization`,
              name: SITE.name,
              alternateName: [SITE.shortName, 'Halo Divisional Championship Europe', 'HaloDC'],
              url: SITE.url,
              logo: absoluteUrl('/logo.png'),
              description: SITE.description,
              sport: 'Esports (Halo)',
              foundingDate: SITE.founded,
              areaServed: 'Europe',
              email: SITE.email,
              sameAs: [SITE.twitch, SITE.discord],
            },
            {
              '@type': 'WebSite',
              '@id': `${SITE.url}/#website`,
              url: SITE.url,
              name: SITE.name,
              alternateName: SITE.shortName,
              inLanguage: 'en-GB',
              publisher: { '@id': `${SITE.url}/#organization` },
            },
          ],
        }} />
      </body>
    </html>
  )
}
