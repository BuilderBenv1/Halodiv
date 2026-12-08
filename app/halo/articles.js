import Link from 'next/link'
import { SOURCES } from '../../lib/halo-content'

// Inline source marker. `refs` on each article lists the same keys in the
// order they are numbered in the "Sources" list underneath.
function Ref({ refs, id }) {
  const n = refs.indexOf(id) + 1
  return (
    <sup>
      <a href={`#source-${n}`} aria-label={`Source ${n}: ${SOURCES[id].publisher}`} className="!no-underline">[{n}]</a>
    </sup>
  )
}

function Answer({ children }) {
  return (
    <div className="mb-8 border-l-2 border-spartan bg-panel px-5 py-4 text-ink">
      <div className="eyebrow mb-1 !text-spartan">Short answer</div>
      {children}
    </div>
  )
}

const competitive = {
  refs: ['hcs2026', 'haloFest', 'support', 'methodical', 'ehlTournaments', 'ehlLan'],
  Body({ refs, league }) {
    const R = (id) => <Ref refs={refs} id={id} />
    return (
      <>
        <Answer>
          <p className="!mb-0">
            Top-level official Halo Infinite esports has wound down. 2025 was the last full Halo Championship Series (HCS) year on Halo Infinite, 2026 was a smaller calendar of partnered events ending with Halo Fest on 11 to 13 December 2026, and no official 2027 programme had been announced when this page was last reviewed. Organised 4v4 carries on through community leagues and tournaments.
          </p>
        </Answer>

        <h2>What official Halo esports looked like in 2026</h2>
        <p>
          Halo Waypoint described 2025 as the final year of official HCS competition on Halo Infinite, then set out a lighter plan for 2026 built on partners instead of a full league season.{R('hcs2026')}
        </p>
        <ul>
          <li><strong>DreamHack Birmingham, 27 to 29 March 2026.</strong> Hosted by DreamHack with HCS as a partner, with a $100,000 prize pool, an open bracket and travel support for top teams. A US DreamHack event was also planned for later in the year.{R('hcs2026')}</li>
          <li><strong>Partner teams.</strong> Cloud9, FaZe, Shopify and Spacestation committed to carrying on as partnered teams.{R('hcs2026')}</li>
          <li><strong>Grassroots support.</strong> HCS said it would work with LVT and European Halo League on online community events and put prize money into them through 2026.{R('hcs2026')} Three Global Grassroots Cups ran between August and October and fed qualification for Halo Fest.{R('haloFest')}</li>
          <li><strong>Halo Fest, 11 to 13 December 2026.</strong> The year closes with a $150,000 HCS Invitational for eight invited teams on Halo Infinite, a $20,000 open 4v4, a $10,000 free-for-all and smaller brackets on Halo: Combat Evolved, Halo 2, Halo 3 and Halo 5.{R('haloFest')}{R('support')}</li>
        </ul>

        <h2>What is confirmed for 2027</h2>
        <p>
          Nothing, at the time of writing. The official esports pages cover events up to Halo Fest and point to the HCS channels for anything after it.{R('haloFest')} A new Halo first-person shooter is in development at Methodical Games under Activision, but it has no title, no release date and no stated esports plan.{R('methodical')} We cover that separately in <Link href="/halo/next-halo-game">the next Halo game: everything confirmed so far</Link>. For how the European side fits together, see <Link href="/halo/european-halo-scene">the European competitive Halo scene</Link>.
        </p>
        <p>
          The practical reading is that Halo Infinite stays the game competitive players are actually playing for the foreseeable future, and that the scene between now and the next release is run by its community.
        </p>

        <h2>Where you can still play organised Halo</h2>
        <ul>
          <li>
            <strong>Halo Divisional Championship.</strong> This league: online only, European teams in skill-based divisions, one series a week{league ? <>, with {league.teams} teams in {league.divisions} divisions this season</> : null}. <Link href="/get-involved">Sign up as a solo, duo, trio or full team</Link>.
          </li>
          <li><strong>European Halo League.</strong> The scrims, tournaments and LAN side of the European scene, and one of the grassroots partners HCS named for 2026.{R('hcs2026')} Its 2026 calendar ended with the European Halo Championship on 7 November at the University of Staffordshire, and it had no further events listed when this page was reviewed.{R('ehlTournaments')}{R('ehlLan')}</li>
          <li><strong>LVT.</strong> The other community organiser HCS named as a 2026 partner.{R('hcs2026')}</li>
          <li><strong>Open brackets at events.</strong> DreamHack and Halo Fest both ran open brackets in 2026, with sign-up for the Halo Fest open handled on FACEIT.{R('hcs2026')}{R('haloFest')}</li>
          <li><strong>Ranked Arena in Halo Infinite.</strong> The in-game ranked playlist uses the same competitive modes and is the simplest way to practise before joining a team.</li>
        </ul>

        <h2>Is competitive Halo dead?</h2>
        <p>
          The salaried, franchised top tier has largely stopped. The game has not. Teams are still scrimming, community leagues are still running full seasons, and the people who turn up every week are the ones who will be here when the next game arrives. That is the reason this league publishes every result and stat line: so the record carries over.
        </p>
      </>
    )
  },
}

const nextGame = {
  refs: ['support', 'methodical', 'pushsquare'],
  Body({ refs }) {
    const R = (id) => <Ref refs={refs} id={id} />
    return (
      <>
        <Answer>
          <p className="!mb-0">
            A new Halo first-person shooter is in development at Methodical Games, a studio Xbox and Activision acquired and announced on 3 December 2026. It has no title, release date or confirmed platforms yet. Halo Studios, formerly 343 Industries, is reported to be staying open in a support role for the existing games.
          </p>
        </Answer>

        <h2>What has been officially confirmed</h2>
        <ul>
          <li><strong>Halo now sits under Activision.</strong> Microsoft moved leadership of the franchise to Activision earlier in 2026, during a period of layoffs at Xbox.{R('support')}</li>
          <li><strong>Methodical Games is leading the next game.</strong> Activision announced on 3 December 2026 that Xbox and Activision had acquired the studio and that it becomes a dedicated Activision studio focused on Halo.{R('methodical')}</li>
          <li><strong>It is a new Halo FPS.</strong> Frank Gigliotti is studio head, and Activision describes the team as veterans of Halo, Titanfall, Gears of War, Fortnite, Destiny and Apex Legends.{R('pushsquare')}</li>
          <li><strong>The stated ambition.</strong> Activision said the team is focused on creating &ldquo;the best Halo game in history&rdquo;.{R('methodical')}</li>
          <li><strong>No reveal date.</strong> The studio says it will announce the game with the community when the time is right.{R('pushsquare')}</li>
        </ul>

        <h2>What is happening to Halo Studios</h2>
        <p>
          Halo Studios was cut back heavily by layoffs during 2026. A rumour that it would close after Halo Fest circulated in early December, but a Variety report cited by Windows Central says the studio stays in operation under Activision, continues to support the current Halo games, and has no changes planned for now.{R('support')} So the accurate description today is a smaller support studio, not a closed one.
        </p>

        <h2>What is not known yet</h2>
        <ul>
          <li>The title, and whether it is a sequel, a reboot or something else. A short teaser showed Master Chief in Halo 3-style armour in cryo sleep; what that means for the story has not been explained.{R('support')}</li>
          <li>A release window. Reporting around the announcement expects a long wait before anything is shown.{R('methodical')}</li>
          <li>Platforms.{R('pushsquare')}</li>
          <li>Whether it ships with ranked play, competitive settings or any esports programme. Nothing has been said about HCS or multiplayer structure.</li>
        </ul>

        <h2>What it means if you play competitively</h2>
        <p>
          Plan around Halo Infinite. With no reveal date for the new game, a competitive launch is unlikely to be close, and no official circuit has been announced for the gap. The scene in that gap is community-run, which we cover in <Link href="/halo/competitive-halo-2027">competitive Halo in 2027</Link>.
        </p>
        <p>
          We will update this page when Activision or Methodical Games announce something. Anything here that is rumour is labelled as rumour.
        </p>
      </>
    )
  },
}

const howTo = {
  refs: [],
  Body() {
    return (
      <>
        <Answer>
          <p className="!mb-0">
            Competitive Halo Infinite is 4v4 on a fixed set of modes and maps. Learn the modes in the in-game Ranked Arena playlist, then join a team: leagues like this one take solo sign-ups and place you with teammates at your level.
          </p>
        </Answer>

        <h2>The format</h2>
        <p>
          Two teams of four. Everyone starts with the same weapon, the motion tracker is off, and weapons and equipment sit in fixed places on the map and come back on set timers. Matches are decided by teamwork, positioning and controlling those pickups.
        </p>

        <h2>The modes you will play</h2>
        <ul>
          <li><strong>Slayer.</strong> First team to 50 kills.</li>
          <li><strong>Capture the Flag.</strong> Take the other team&rsquo;s flag back to your base. League games are played to three or five captures depending on the map.</li>
          <li><strong>Oddball.</strong> Hold the ball to score time. Played over rounds, first to win two.</li>
          <li><strong>Strongholds.</strong> Three zones on the map. Hold two or more to score, first to 250.</li>
          <li><strong>King of the Hill.</strong> One hill at a time that moves around the map. Hold it to fill the bar and bank a point.</li>
        </ul>
        <p>
          These are the modes that appear in the results on this site, on maps including Recharge, Live Fire, Lattice, Aquarius, Streets, Vacancy, Origin, Solitude, Empyrean and Forbidden.
        </p>

        <h2>How a series works</h2>
        <p>
          You do not play one game, you play a series: best of five or best of seven, with a mix of objective modes and Slayer. In this league each team plays one series a week against another team in its division, and the table is ranked on series wins and then map difference. The <Link href="/about">format page</Link> has the detail.
        </p>

        <h2>Tracking your games</h2>
        <p>
          Competitive series are played as custom games, and stats sites such as Leaf group those games into a single &ldquo;scrim&rdquo; page with every map, score and player stat. In this league the scrim link is how a result is submitted, and it is where the <Link href="/leaderboards">player leaderboards</Link> come from.
        </p>

        <h2>Finding a team</h2>
        <ol>
          <li>Play Ranked Arena until the modes and callouts feel familiar.</li>
          <li><Link href="/get-involved">Sign up to the league</Link> on your own or with friends. Solos, duos and trios are combined into teams of four.</li>
          <li>Join the Discord server, which is where teams arrange matches and look for players.</li>
          <li>Check the <Link href="/free-agents">free agents list</Link> if you already have a team and need another player.</li>
        </ol>

        <h2>What to expect in your first season</h2>
        <p>
          Divisions exist so that new teams are not thrown in against the best in the league. Look at the <Link href="/standings">current standings</Link> and open a few <Link href="/fixtures">results</Link> to see how close the series in each division are, then pick up the habits every improving team has: agree callouts, review a lost game together, and turn up every week.
        </p>
      </>
    )
  },
}

const scene = {
  refs: ['ehl', 'ehlTournaments', 'ehlLan', 'hcs2026', 'haloFest'],
  Body({ refs, league }) {
    const R = (id) => <Ref refs={refs} id={id} />
    return (
      <>
        <Answer>
          <p className="!mb-0">
            European competitive Halo is community-run. The Halo Divisional Championship is the online league, with weekly series in skill-based divisions. European Halo League runs scrims, tournaments and the LAN events. The two are separate organisations, and plenty of teams and players do both.
          </p>
        </Answer>

        <h2>The online league: Halo Divisional Championship</h2>
        <p>
          HDC is a ladder you play from home. Teams of four are placed in divisions by skill and play one best-of-five or best-of-seven series a week{league ? <>; this season that is {league.teams} teams in {league.divisions} divisions</> : null}. There are no wagers and no prize money in the league. What you play for is your place in the table and a record that is kept: every series, map and player stat line is published, and the <Link href="/records">all-time records</Link> go back to the first season in January 2026.
        </p>
        <p>
          If you remember ladder sites from earlier Halo games, it is that idea, for Halo only and without the money. <Link href="/get-involved">Sign up as a solo, duo, trio or full team</Link>.
        </p>

        <h2>Scrims, tournaments and LANs: European Halo League</h2>
        <p>
          European Halo League (EHL) is operated by Atlas Esports and describes itself as a competition platform for Halo Infinite players in Europe, with open scrims, a seasons ladder and tournaments. It is an HCS Grassroots Partner.{R('ehl')}{R('hcs2026')}
        </p>
        <p>
          EHL is also where European LAN play happens. Its LAN results list four events: European Halo Kick-Off 2025 (25 to 26 January 2025), European Halo Championship 2025 (8 to 10 November 2025), European Halo Kick-Off 2026 (7 March 2026) and European Halo Summer Clash 2026 (30 to 31 May 2026).{R('ehlLan')} Its 2026 season, the Road to the European Halo Championship, finished with the championship itself on 7 November 2026 at the University of Staffordshire&rsquo;s esports arena in Stoke-on-Trent.{R('ehlTournaments')}
        </p>
        <p>
          HDC is not affiliated with EHL. The overlap is the players: names on HDC rosters also appear in EHL tournament and LAN results, which is how a small scene should work. Play your league series in the week, and travel to a LAN when there is one.
        </p>

        <h2>Official events that came to Europe</h2>
        <p>
          The Halo Championship Series partnered with DreamHack for Halo at DreamHack Birmingham on 27 to 29 March 2026, with a $100,000 prize pool and an open bracket.{R('hcs2026')} The official 2026 calendar ends with Halo Fest in Seattle in December.{R('haloFest')}
        </p>

        <h2>What is on the calendar now</h2>
        <p>
          For LAN play, nothing yet. When this page was reviewed, EHL listed every tournament as completed and showed no upcoming events, and no official Halo Infinite event had been announced for 2027.{R('ehlTournaments')}{R('haloFest')} That can change quickly, and we will update this page when it does.
        </p>
        <p>
          Online play has not stopped. The league season is under way, with <Link href="/fixtures">fixtures every week</Link> and the <Link href="/standings">standings</Link> updated as results come in. More on the wider picture in <Link href="/halo/competitive-halo-2027">competitive Halo in 2027</Link>.
        </p>
      </>
    )
  },
}

export const ARTICLE_BODIES = {
  'european-halo-scene': scene,
  'competitive-halo-2027': competitive,
  'next-halo-game': nextGame,
  'how-to-play-competitive-halo': howTo,
}
