import PageHeader from '../components/ui/PageHeader'
import LeagueTools from '../components/tools/LeagueTools'
import { pageMeta } from '../../lib/seo'

export const metadata = pageMeta({
  title: 'Submit a Match Result',
  description: 'Team captains: submit your Halo Divisional Championship series result by pasting the Leaf scrim link.',
  path: '/submit',
  noindex: true,
})

export default function SubmitPage() {
  return (
    <>
      <PageHeader
        eyebrow="Team tools"
        title="Submit a match result"
        lede="Paste the Leaf scrim link for your series. The maps, scores and stats are read from it and the standings update once you confirm."
        trail={[{ name: 'Submit a result', href: '/submit' }]}
      />
      <LeagueTools view="submit" />
    </>
  )
}
