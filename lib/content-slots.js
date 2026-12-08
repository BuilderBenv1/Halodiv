// Every piece of page text an admin can edit, with its built-in default.
// To make another piece of text editable: add a slot here, then read it on
// the page with c('its.key'). Nothing else needs to change.
//
// Placeholders that are filled in with live league numbers when shown:
//   {season} {teams} {divisions} {weeks} {seasons} {series} {games} {players}

export const PLACEHOLDERS = ['season', 'teams', 'divisions', 'weeks', 'seasons', 'series', 'games', 'players']

export const CONTENT_GROUPS = [
  {
    id: 'site',
    title: 'Whole site',
    slots: [
      { key: 'site.announcement', label: 'Announcement bar', hint: 'Shown at the top of every page. Leave empty to hide it.', default: '' },
      { key: 'site.announcementLink', label: 'Announcement link', hint: 'Optional. A page on this site such as /get-involved, or a full https:// address.', default: '' },
      { key: 'site.footer', label: 'Footer description', multiline: true, default: 'The online league of the European competitive Halo scene. Weekly 4v4 series, divisions by skill, every result and stat line on record. Online only, and not affiliated with European Halo League or HCS.' },
    ],
  },
  {
    id: 'home',
    title: 'Overview page',
    slots: [
      { key: 'home.eyebrow', label: 'Small line above the title', default: 'European competitive Halo · online league · since January 2026' },
      { key: 'home.lede', label: 'Intro paragraph', multiline: true, default: 'The online ladder for European competitive Halo. Teams of four are ranked in divisions, play a series a week, and every result and stat line goes on the record. No wagers and no prize money: you play for your place in the table.' },
      { key: 'home.step1.title', label: 'How it works, step 1 title', default: 'Sign up alone or with friends' },
      { key: 'home.step1.body', label: 'How it works, step 1 text', multiline: true, default: 'Enter as a solo, duo or trio and the admins place you in a team, or bring a full team of four.' },
      { key: 'home.step2.title', label: 'How it works, step 2 title', default: 'Get placed in a division' },
      { key: 'home.step2.body', label: 'How it works, step 2 text', multiline: true, default: 'Teams are grouped by skill so the series you play are close. Every division has its own table.' },
      { key: 'home.step3.title', label: 'How it works, step 3 title', default: 'Play one series a week' },
      { key: 'home.step3.body', label: 'How it works, step 3 text', multiline: true, default: 'Arrange your match with the other team, play it, then submit the result with a Leaf scrim link. Standings and stats update from there.' },
    ],
  },
  {
    id: 'join',
    title: 'Join page',
    slots: [
      { key: 'join.lede', label: 'Intro paragraph', multiline: true, default: 'All skill levels are welcome. Sign up on your own, with one or two friends, or as a full team of four, and the admins will sort the divisions before the next season starts.' },
      { key: 'join.steps', label: 'What happens after you sign up', hint: 'One step per line.', multiline: true, lines: true, default: 'Your signup goes to the admins straight away and shows on the free agents list.\nSolos, duos and trios are combined into teams of four. Full teams are placed as they are.\nTeams are put into a division and the fixtures are published on this site.\nAnnouncements and match scheduling happen on Discord, so join the server as well.' },
      { key: 'join.note', label: 'Extra note under the steps', hint: 'Optional, for example when signups close for the next season.', multiline: true, default: '' },
    ],
  },
  {
    id: 'freeagents',
    title: 'Free agents page',
    slots: [
      { key: 'freeagents.lede', label: 'Intro paragraph', multiline: true, default: 'Players who have signed up for {season} and are waiting to be placed in a team. Recruitment happens on Discord: if you need a fourth, or a team, this is who is available.' },
    ],
  },
  {
    id: 'veto',
    title: 'Map veto',
    slots: [
      { key: 'veto.intro', label: 'Intro paragraph', multiline: true, default: 'Pick and ban the maps for your series. One captain creates a room and sends the link to the other. Each team bans a map, then you take turns picking the games.' },
      { key: 'veto.pool', label: 'Map pool', hint: 'One map per line, then a colon and the modes it can be played on, separated by commas. Maps need Slayer listed to be available for the Slayer games. Changes apply to rooms created afterwards.', multiline: true, lines: true, default: 'Aquarius: Capture the Flag\nEmpyrean: Capture the Flag\nLattice: King of the Hill, Oddball\nLive Fire: Slayer, Strongholds, Oddball, King of the Hill\nOrigin: Slayer, Capture the Flag\nRecharge: Slayer, Strongholds, Oddball, King of the Hill\nSolitude: Slayer, King of the Hill\nStreets: Slayer, Oddball, King of the Hill' },
    ],
  },
  {
    id: 'about',
    title: 'About page',
    slots: [
      { key: 'about.lede', label: 'Intro line', multiline: true, default: 'The online league of the European competitive Halo scene: Halo Infinite 4v4, a division for every skill level, one series a week.' },
      { key: 'about.short', label: 'The short version', hint: 'Leave a blank line between paragraphs.', multiline: true, default: 'HDC is a league, not a one-off tournament. Teams are placed in divisions by skill, each team plays one series a week against another team in its division, and the table is settled over the season. It started in January 2026 and has run {seasons} seasons since, with {series} series and {games} games on record.\n\n{season} has {teams} teams in {divisions} divisions. The standings, fixtures, results, player leaderboards and all-time records are all public.' },
      { key: 'about.scene', label: 'Where it fits in the scene', multiline: true, default: 'HDC is the online side: a ladder you play from home, for standing and not for money. The LAN side of European Halo is run by European Halo League, a separate organisation that HDC is not affiliated with. Plenty of teams do both.' },
      { key: 'about.format', label: 'Format', hint: 'One rule per line. Text before the first colon is shown in bold.', multiline: true, lines: true, default: 'Game: Halo Infinite, 4v4.\nDivisions: teams are grouped by skill, and each division has its own table.\nFixtures: one series per team per week, arranged between the two teams.\nSeries: best of five or best of seven.\nTable: ranked by series wins, then map difference.\nResults: submitted with a Leaf scrim link, which carries the maps, scores and player stats.' },
      {
        key: 'about.faq',
        label: 'Questions and answers',
        type: 'faq',
        default: [
          { q: 'What is the Halo Divisional Championship?', a: 'The Halo Divisional Championship (HDC) is the online league of the European competitive Halo scene. Teams of four play Halo Infinite in skill-based divisions, one series a week, and every result and player stat is published on this site. Think of an old-style online ladder, for Halo only and without the money. It has run since January 2026 and is now in {season}.' },
          { q: 'Is there prize money, or do teams play for money?', a: 'No. There are no wagers and no prize money in the league. Teams play for their place in the table and for a record that is kept across seasons.' },
          { q: 'Does HDC run LAN events? Is it part of European Halo League?', a: 'HDC is online only and is not affiliated with European Halo League (EHL). EHL runs scrims, tournaments and the European LAN events. The two are separate organisations in the same scene, and many HDC teams and players also compete at EHL events.' },
          { q: 'Who can play?', a: 'All skill levels are welcome. The league is organised for European players, and teams are grouped into divisions so that you play opponents at a similar level.' },
          { q: 'Do I need a full team to sign up?', a: 'No. You can sign up as a solo, a duo or a trio and the admins will place you in a team, or you can enter a full team of four.' },
          { q: 'How are series scored and how is the table decided?', a: 'Each fixture is a best-of-five or best-of-seven series. Teams are ranked by series wins, and ties are broken on map difference (maps won minus maps lost).' },
          { q: 'Which modes and maps are played?', a: 'Halo Infinite 4v4 on competitive settings. Series recorded so far include Slayer, Capture the Flag, Oddball, Strongholds and King of the Hill, on maps such as Recharge, Live Fire, Lattice, Aquarius, Streets, Vacancy, Origin, Solitude, Empyrean and Forbidden.' },
          { q: 'How long is a season?', a: 'Seasons run for several weeks, with one series per team each week. {season} is {weeks} weeks long.' },
          { q: 'How are results and stats recorded?', a: 'After a series, a team submits the Leaf scrim link for it. Leaf is a Halo Infinite stats site that groups the games of a series together. The league reads the maps, modes, scores and player stats from it, and the standings and leaderboards update.' },
          { q: 'Is this an official Halo esports league?', a: 'No. HDC is a fan-run community league. It is not affiliated with, endorsed by or sponsored by Microsoft, Halo Studios, Activision or the Halo Championship Series.' },
          { q: 'Is competitive Halo still going?', a: 'Yes, at community level. The official Halo Championship Series ran its last full Halo Infinite season in 2025 and a smaller calendar of partnered events in 2026. Organised 4v4 continues through community leagues like this one while the next Halo game is in development.' },
          { q: 'What happens when the next Halo game comes out?', a: 'The league format of divisions, weekly series and published stats is not tied to one game. When the next Halo title with competitive multiplayer arrives, the plan is to run HDC seasons on it.' },
        ],
      },
    ],
  },
]

export const CONTENT_SLOTS = Object.fromEntries(CONTENT_GROUPS.flatMap(g => g.slots).map(s => [s.key, s]))

export const MAX_TEXT_LENGTH = 4000
export const MAX_FAQ_ITEMS = 40

// Checks and tidies a value an admin submitted. Returns null if it is not
// acceptable for the slot.
export function cleanContentValue(slot, value) {
  if (slot.type === 'faq') {
    if (!Array.isArray(value) || value.length > MAX_FAQ_ITEMS) return null
    const items = []
    for (const item of value) {
      const q = typeof item?.q === 'string' ? item.q.trim() : ''
      const a = typeof item?.a === 'string' ? item.a.trim() : ''
      if (!q && !a) continue
      if (!q || !a || q.length > 300 || a.length > MAX_TEXT_LENGTH) return null
      items.push({ q, a })
    }
    return items
  }
  if (typeof value !== 'string' || value.length > MAX_TEXT_LENGTH) return null
  const text = slot.multiline ? value.replace(/\r\n/g, '\n').trim() : value.replace(/\s+/g, ' ').trim()
  return text
}
