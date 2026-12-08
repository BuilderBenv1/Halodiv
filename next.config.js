/** @type {import('next').NextConfig} */

// Old links used a single page with ?view=. Send each to its real route so
// links already shared in Discord keep working.
const LEGACY_VIEWS = {
  standings: '/standings',
  fixtures: '/fixtures',
  leaderboards: '/leaderboards',
  submit: '/submit',
  getinvolved: '/get-involved',
  admin: '/admin',
}

const nextConfig = {
  reactStrictMode: true,
  async redirects() {
    return [
      // One canonical host: the old Vercel address forwards to the domain.
      {
        source: '/:path*',
        has: [{ type: 'host', value: 'halodiv.vercel.app' }],
        destination: 'https://www.halodc.co.uk/:path*',
        permanent: true,
      },
      ...Object.entries(LEGACY_VIEWS).map(([view, destination]) => ({
        source: '/',
        has: [{ type: 'query', key: 'view', value: view }],
        destination,
        permanent: true,
      })),
      { source: '/schedule', destination: '/fixtures', permanent: true },
      { source: '/join', destination: '/get-involved', permanent: true },
      { source: '/signup', destination: '/get-involved', permanent: true },
      { source: '/rules', destination: '/about', permanent: true },
    ]
  },
}

module.exports = nextConfig
