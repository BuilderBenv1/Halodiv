import PageHeader from '../../components/ui/PageHeader'
import VetoRoom from './VetoRoom'

export const metadata = {
  title: 'Map veto room',
  robots: { index: false, follow: false },
}

export default function VetoRoomPage({ params }) {
  const code = String(params.code || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6)
  return (
    <>
      <PageHeader
        eyebrow="Team tools"
        title="Map veto"
        trail={[{ name: 'Map veto', href: '/veto' }, { name: `Room ${code}`, href: `/veto/${code}` }]}
      />
      <VetoRoom code={code} />
    </>
  )
}
