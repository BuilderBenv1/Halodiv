import Image from 'next/image'
import Link from 'next/link'
import NavLinks from './NavLinks'
import MobileNav from './MobileNav'
import TextScale from './TextScale'
import { NAV, TOOL_NAV, SITE, SPONSORS } from '../../../lib/site'

const BOTTOM = ['/', '/standings', '/fixtures', '/leaderboards', '/get-involved']

function TwitchIcon() {
  return (
    <svg aria-hidden="true" className="h-4 w-4" fill="currentColor" viewBox="0 0 24 24">
      <path d="M11.571 4.714h1.715v5.143H11.57zm4.715 0H18v5.143h-1.714zM6 0L1.714 4.286v15.428h5.143V24l4.286-4.286h3.428L22.286 12V0zm14.571 11.143l-3.428 3.428h-3.429l-3 3v-3H6.857V1.714h13.714Z" />
    </svg>
  )
}

// Only same-site paths and https links are allowed in the announcement bar.
function safeLink(href) {
  const value = String(href || '').trim()
  if (/^\/[^/\\]/.test(value) || value === '/') return { href: value, external: false }
  if (/^https:\/\//i.test(value)) return { href: value, external: true }
  return null
}

export default function AppShell({ seasonLabel, announcement, announcementLink, footerText, children }) {
  const notice = String(announcement || '').trim()
  const noticeLink = safeLink(announcementLink)
  const bottomItems = BOTTOM.map(href => NAV.find(n => n.href === href))
  return (
    <>
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[70] focus:bg-scan focus:px-4 focus:py-2 focus:text-void">Skip to content</a>
      <div className="mx-auto max-w-shell lg:flex">
        <aside className="hidden w-60 shrink-0 border-r border-edge lg:block">
          <div className="sticky top-0 flex h-screen flex-col overflow-y-auto py-6">
            <Link href="/" className="mb-6 block px-4">
              <Image src="/hdc-wordmark.png" alt="HDC" width={800} height={339} priority className="h-auto w-40" />
              <span className="mt-2 block font-display text-[0.7rem] font-semibold uppercase leading-tight tracking-[0.1em] text-ink-dim">
                Halo Divisional Championship
              </span>
            </Link>
            <nav aria-label="Primary">
              <NavLinks items={NAV} />
            </nav>
            <div className="mt-6 px-4"><div className="eyebrow text-ink-dim">Team tools</div></div>
            <nav aria-label="Team tools" className="mt-1">
              <NavLinks items={TOOL_NAV} />
            </nav>
            <div className="mt-auto px-4 pt-6 text-xs text-ink-dim">
              <a href={SITE.discord} target="_blank" rel="noopener noreferrer" className="block py-1 hover:text-scan">Discord</a>
              <a href={SITE.twitch} target="_blank" rel="noopener noreferrer" className="block py-1 hover:text-scan">Twitch</a>
            </div>
          </div>
        </aside>

        <div className="min-w-0 flex-1">
          <header className="sticky top-0 z-40 border-b border-edge bg-void">
            <div className="flex h-16 items-center gap-3 px-4 sm:px-6 lg:px-10">
              <Link href="/" className="flex items-center lg:hidden">
                <Image src="/hdc-wordmark.png" alt="HDC, Halo Divisional Championship" width={800} height={339} priority className="h-9 w-auto" />
              </Link>
              {seasonLabel && (
                <div className="hidden items-center gap-2 lg:flex">
                  <span className="h-2 w-2 rounded-full bg-spartan" aria-hidden="true" />
                  <span className="font-display text-xs font-semibold uppercase tracking-[0.12em] text-ink-dim">{seasonLabel} in progress</span>
                </div>
              )}
              <div className="ml-auto flex items-center gap-2 sm:gap-3">
                <TextScale />
                <a
                  href={SITE.twitch}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hidden h-10 items-center gap-2 border border-[#9146FF]/50 bg-[#9146FF]/15 px-3 font-display text-xs font-semibold uppercase tracking-[0.1em] text-[#C9A9FF] hover:bg-[#9146FF]/25 sm:flex"
                >
                  <TwitchIcon /> Watch
                </a>
                <Link href="/get-involved" className="btn btn-primary !py-2.5">Join</Link>
                <MobileNav items={NAV} toolItems={TOOL_NAV} bottomItems={bottomItems} />
              </div>
            </div>
          </header>

          {notice && (
            <div role="status" className="border-b border-spartan/40 bg-spartan/10 px-4 py-2.5 text-center text-sm text-ink sm:px-6 lg:px-10">
              {noticeLink ? (
                <a href={noticeLink.href} {...(noticeLink.external ? { target: '_blank', rel: 'noopener noreferrer' } : {})} className="underline decoration-spartan underline-offset-4 hover:text-spartan">
                  {notice}
                </a>
              ) : notice}
            </div>
          )}

          <main id="main" className="px-4 py-8 sm:px-6 lg:px-10 lg:py-10">{children}</main>

          <footer className="border-t border-edge px-4 pb-28 pt-10 sm:px-6 lg:px-10 lg:pb-10">
            <div className="grid gap-8 md:grid-cols-3">
              <div>
                <div className="eyebrow mb-2">The league</div>
                <p className="max-w-sm text-sm text-ink-dim">
                  {footerText}
                </p>
              </div>
              <div>
                <div className="eyebrow mb-2">Get in touch</div>
                <ul className="space-y-1 text-sm text-ink-dim">
                  <li><a className="hover:text-scan" href={SITE.discord} target="_blank" rel="noopener noreferrer">Join the Discord server</a></li>
                  <li><a className="hover:text-scan" href={SITE.twitch} target="_blank" rel="noopener noreferrer">Watch on Twitch</a></li>
                  <li><a className="hover:text-scan" href={`mailto:${SITE.email}`}>{SITE.email}</a></li>
                  <li>{SITE.contactName}</li>
                </ul>
              </div>
              <div>
                <div className="eyebrow mb-2">Partners</div>
                <ul className="space-y-1 text-sm text-ink-dim">
                  {SPONSORS.map(s => (
                    <li key={s.href}><a className="hover:text-scan" href={s.href} target="_blank" rel="noopener noreferrer">{s.name}</a></li>
                  ))}
                </ul>
              </div>
            </div>
            <div className="rule-cap my-6" />
            <p className="max-w-4xl text-xs leading-relaxed text-ink-dim">
              Halo Divisional Championship is a fan-run community league. It is not affiliated with, endorsed by or sponsored by Microsoft, Xbox Game Studios, Halo Studios or Activision. Halo is a trademark of the Microsoft group of companies.
            </p>
          </footer>
        </div>
      </div>
    </>
  )
}
