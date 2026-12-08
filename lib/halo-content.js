// Editorial facts for the Halo hub. Every claim here is tied to a source in
// SOURCES. When something changes, update LAST_REVIEWED and the relevant
// entry — the articles, the overview teaser and llms.txt all read from here.

export const LAST_REVIEWED = '2026-12-08'

export const SOURCES = {
  hcs2026: { title: 'Halo Esports 2026 Update', publisher: 'Halo Waypoint', url: 'https://www.halowaypoint.com/news/halo-esports-2026-update' },
  haloFest: { title: 'Esports at Halo Fest 2026', publisher: 'Halo Waypoint', url: 'https://www.halowaypoint.com/news/halo-fest-competition' },
  methodical: { title: 'Xbox and Activision acquire Methodical Games to lead Halo', publisher: 'Windows Central', url: 'https://www.windowscentral.com/gaming/halo/xbox-and-activision-acquire-methodical-games-to-lead-halo-respawn-and-infinity-ward-alumni-in-tow' },
  support: { title: 'Halo Studios will continue supporting existing games under Activision leadership', publisher: 'Windows Central', url: 'https://www.windowscentral.com/gaming/halo/halo-studios-will-continue-supporting-under-activision' },
  pushsquare: { title: 'New Halo Developer Announced as Methodical Games, Under Activision', publisher: 'Push Square', url: 'https://www.pushsquare.com/news/2026/12/new-halo-developer-announced-as-methodical-games-under-activision' },
  ehl: { title: 'European Halo League', publisher: 'Atlas Esports', url: 'https://europeanhalo.atlasesports.gg' },
  ehlTournaments: { title: 'European Halo League tournaments', publisher: 'Atlas Esports', url: 'https://europeanhalo.atlasesports.gg/tournaments' },
  ehlLan: { title: 'European Halo League LAN results', publisher: 'Atlas Esports', url: 'https://europeanhalo.atlasesports.gg/lan-results' },
  dreamhack: { title: 'Halo at DreamHack Birmingham', publisher: 'DreamHack', url: 'https://dreamhack.com/birmingham/halo/' },
}

export const ARTICLES = [
  {
    slug: 'european-halo-scene',
    title: 'The European competitive Halo scene: who runs what',
    short: 'The European Halo scene',
    description:
      'How competitive Halo in Europe is organised now: the online league, the scrims, tournaments and LAN events, the visiting official events, and how the pieces fit together.',
    published: '2026-12-08',
  },
  {
    slug: 'competitive-halo-2027',
    title: 'Competitive Halo in 2027: what is left and where to play',
    short: 'State of competitive Halo',
    description:
      'Where competitive Halo stands after the final official Halo Infinite season: what HCS ran in 2026, what is confirmed for 2027, and where you can still play organised 4v4.',
    published: '2026-12-08',
  },
  {
    slug: 'next-halo-game',
    title: 'The next Halo game: everything confirmed so far',
    short: 'The next Halo game',
    description:
      'Halo now sits under Activision, with Methodical Games leading a new Halo FPS. What has been officially confirmed, what is only rumour, and what it means for competitive play.',
    published: '2026-12-08',
  },
  {
    slug: 'how-to-play-competitive-halo',
    title: 'How to start playing competitive Halo',
    short: 'Getting into competitive Halo',
    description:
      'A plain guide to competitive Halo Infinite: the 4v4 format, the modes and maps league teams play, how series are scored, and how to find a team.',
    published: '2026-12-08',
  },
]

export function getArticle(slug) {
  return ARTICLES.find(a => a.slug === slug) || null
}
