import PageHeader from '../components/ui/PageHeader'
import LeagueTools from '../components/tools/LeagueTools'

export const metadata = {
  title: 'Admin',
  robots: { index: false, follow: false },
}

export default function AdminPage() {
  return (
    <>
      <PageHeader eyebrow="Team tools" title="League admin" trail={[{ name: 'Admin', href: '/admin' }]} />
      <LeagueTools view="admin" />
    </>
  )
}
