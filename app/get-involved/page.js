import Panel from '../components/ui/Panel'
import PageHeader from '../components/ui/PageHeader'
import LeagueTools from '../components/tools/LeagueTools'
import { pageMeta } from '../../lib/seo'
import { SITE } from '../../lib/site'

export const revalidate = 60

export const metadata = pageMeta({
  title: 'Join a Halo League: Sign Up as a Solo, Duo, Trio or Team',
  description: 'Sign up to play in the Halo Divisional Championship, the online league of the European competitive Halo scene. Enter alone, as a duo or trio, or bring a full team of four. Sponsors, casters and volunteers welcome too.',
  path: '/get-involved',
})

const WAYS = [
  { title: 'Sponsor or partner', body: 'Put your name on a division or the broadcast. Tell us what you have in mind.', subject: 'Sponsorship Inquiry', cta: 'Email about sponsorship' },
  { title: 'Cast or create content', body: 'Commentate league matches or make content around the season.', subject: 'Content Creator Inquiry', cta: 'Email about casting' },
  { title: 'Help run the league', body: 'Admins, moderators and volunteers keep the fixtures moving. More hands are welcome.', subject: 'Volunteer Inquiry', cta: 'Email about volunteering' },
]

export default function GetInvolvedPage() {
  return (
    <>
      <PageHeader
        eyebrow="Enlist"
        title="Join the Halo Divisional Championship"
        lede="All skill levels are welcome. Sign up on your own, with one or two friends, or as a full team of four, and the admins will sort the divisions before the next season starts."
        trail={[{ name: 'Join the league', href: '/get-involved' }]}
      />

      <div className="grid gap-8 xl:grid-cols-[1.2fr_1fr]">
        <section aria-labelledby="signup-title">
          <h2 id="signup-title" className="sr-only">Sign up to play</h2>
          <LeagueTools view="signup" />
        </section>

        <section aria-labelledby="next-title" className="space-y-4">
          <Panel bodyClassName="px-6 py-6">
            <h2 id="next-title" className="font-display text-lg font-semibold text-ink">What happens after you sign up</h2>
            <ol className="mt-3 list-decimal space-y-2 pl-5 text-sm text-ink-dim marker:text-scan-dim">
              <li>Your signup goes to the admins straight away and shows on the free agents list.</li>
              <li>Solos, duos and trios are combined into teams of four. Full teams are placed as they are.</li>
              <li>Teams are put into a division and the fixtures are published on this site.</li>
              <li>Announcements and match scheduling happen on Discord, so join the server as well.</li>
            </ol>
            <a href={SITE.discord} target="_blank" rel="noopener noreferrer" className="btn mt-5 bg-[#5865F2] text-white hover:bg-[#4752C4]">Join the Discord server</a>
          </Panel>
        </section>
      </div>

      <section aria-labelledby="ways-title" className="mt-12">
        <h2 id="ways-title" className="mb-4 font-display text-xl font-semibold text-ink">Other ways to get involved</h2>
        <div className="grid gap-4 md:grid-cols-3">
          {WAYS.map(w => (
            <Panel key={w.title} bodyClassName="flex h-full flex-col px-5 py-5">
              <h3 className="font-display text-lg font-semibold text-ink">{w.title}</h3>
              <p className="mt-2 flex-1 text-sm text-ink-dim">{w.body}</p>
              <a href={`mailto:${SITE.email}?subject=${encodeURIComponent(w.subject)}`} className="mt-4 text-sm font-semibold text-scan hover:text-white">{w.cta} →</a>
            </Panel>
          ))}
        </div>
      </section>

      <section id="contact" aria-labelledby="contact-title" className="mt-12 max-w-3xl scroll-mt-24">
        <h2 id="contact-title" className="mb-4 font-display text-xl font-semibold text-ink">Send us a message</h2>
        <LeagueTools view="contact" />
        <p className="mt-4 text-sm text-ink-dim">
          Or reach us directly at <a href={`mailto:${SITE.email}`} className="text-scan hover:text-white">{SITE.email}</a>, or message {SITE.contactName}.
        </p>
      </section>
    </>
  )
}
