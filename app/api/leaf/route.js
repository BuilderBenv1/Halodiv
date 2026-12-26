import crypto from 'node:crypto'
import { NextResponse } from 'next/server'

export const maxDuration = 60

const LEAF = 'https://leafapp.co'
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36'

function sleep(ms) {
  return new Promise(r => setTimeout(r, ms))
}

// Leaf sits behind Anubis, which returns a challenge page with status 200. The
// marker sits well down the document, not in the first couple of KB.
function isBotChallenge(text) {
  if (!text) return false
  const head = text.slice(0, 6000).toLowerCase()
  if (!head.includes('<html')) return false
  return head.includes('anubis') || head.includes('not a bot') || head.includes('/.within.website/')
}

// Anubis cookies are bound to the client IP and the User-Agent that solved
// them, and Vercel invocations do not share an IP. So this is a short-lived
// hint, never trusted on its own: every reuse is verified by retrying.
let anubisCookie = null
let anubisCookieAt = 0
const COOKIE_TTL = 4 * 60 * 1000

async function solveAnubis(html, url, setCookies) {
  const script = html.match(/<script[^>]*id="anubis_challenge"[^>]*>([\s\S]*?)<\/script>/)
  if (!script) return null

  let parsed
  try { parsed = JSON.parse(script[1]) } catch { return null }

  // New format: challenge is an object with randomData + id. Old format: a hex string.
  const data = parsed.challenge && typeof parsed.challenge === 'object' ? parsed.challenge : {}
  const randomData = data.randomData || (typeof parsed.challenge === 'string' ? parsed.challenge : null)
  const id = data.id || parsed.id || null
  if (!randomData) return null

  const difficulty = Number(parsed.rules?.difficulty ?? data.difficulty ?? 4)
  const zeroBytes = Math.floor(difficulty / 2)
  const oddNibble = difficulty % 2 === 1
  const started = Date.now()

  const prefix = Buffer.from(randomData, 'utf8')
  const buf = Buffer.alloc(prefix.length + 20)

  let nonce = 0
  let digest = null

  for (;;) {
    const nonceStr = String(nonce)
    prefix.copy(buf, 0)
    buf.write(nonceStr, prefix.length, 'utf8')
    const d = crypto.createHash('sha256').update(buf.subarray(0, prefix.length + nonceStr.length)).digest()

    let ok = true
    for (let i = 0; i < zeroBytes; i++) {
      if (d[i] !== 0) { ok = false; break }
    }
    if (ok && oddNibble && (d[zeroBytes] >> 4) !== 0) ok = false

    if (ok) { digest = d; break }
    nonce++
    if ((nonce & 0x7ff) === 0 && Date.now() - started > 45000) return null
  }

  // The challenge page's own verification cookie must ride along with the proof
  const verification = setCookies.map(c => c.split(';')[0]).filter(Boolean).join('; ')

  const pass = new URL('/.within.website/x/cmd/anubis/api/pass-challenge', LEAF)
  pass.searchParams.set('id', id || '')
  pass.searchParams.set('response', digest.toString('hex'))
  pass.searchParams.set('nonce', String(nonce))
  pass.searchParams.set('redir', url)
  pass.searchParams.set('elapsedTime', String(Date.now() - started))

  const res = await fetch(pass, {
    redirect: 'manual',
    headers: {
      'User-Agent': UA,
      Accept: '*/*',
      ...(verification ? { Cookie: verification } : {}),
    },
  })
  const cookies = res.headers.getSetCookie?.() ?? []
  const cookie = cookies.map(c => c.split(';')[0]).filter(Boolean).join('; ')
  if (!cookie) return null

  anubisCookie = cookie
  anubisCookieAt = Date.now()
  return cookie
}

async function leafFetch(path, { tries = 3, solve = true } = {}) {
  const url = path.startsWith('http') ? path : LEAF + path
  const headers = {
    'User-Agent': UA,
    Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
    'Accept-Language': 'en-GB,en;q=0.9',
    Referer: LEAF + '/',
  }

  const attempt = async cookie => {
    const res = await fetch(url, {
      cache: 'no-store',
      headers: cookie ? { ...headers, Cookie: cookie } : headers,
    })
    const setCookies = res.headers.getSetCookie?.() ?? []
    const text = await res.text()
    return { res, text, setCookies }
  }

  let wait = 1500
  let solved = false

  for (let i = 0; i < tries; i++) {
    const fresh = anubisCookie && Date.now() - anubisCookieAt < COOKIE_TTL
    const { res, text, setCookies } = await attempt(fresh ? anubisCookie : null)

    if (res.status === 429) { await sleep(wait); wait *= 2; continue }
    if (isBotChallenge(text)) {
      if (solve && !solved) {
        solved = true
        const cookie = await solveAnubis(text, url, setCookies)
        if (cookie) {
          const retried = await attempt(cookie)
          if (!isBotChallenge(retried.text)) {
            if (!retried.res.ok) return { ok: false, challenged: false, text: retried.text }
            return { ok: true, challenged: false, text: retried.text }
          }
        }
        continue
      }
      anubisCookie = null
      return { ok: false, challenged: true, text }
    }
    if (!res.ok) return { ok: false, challenged: false, text }
    return { ok: true, challenged: false, text }
  }
  return { ok: false, challenged: true, text: '' }
}

function decodeEntities(str) {
  return str
    .replace(/&#0*39;|&apos;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&')
    .trim()
}

// Strip a table row down to its bare values in column order. Cell boundaries
// are not reliable, so nothing here indexes into <td> elements. The gamertag
// link is dropped, so the first token is the first numeric column.
function rowTokens(row) {
  return row
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/<a\b[^>]*>[\s\S]*?<\/a>/g, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .split(' ')
    .filter(Boolean)
}

const number = str => parseInt(String(str || '').replace(/[,\s]/g, '')) || 0

export async function POST(request) {
  try {
    const { scrimUrl, scrimId: wantedScrim, gameIds: wantedGames } = await request.json()

    // Stat lines for games already in the league, used to backfill series that
    // were recorded while Leaf's stats were unreadable. Reads game pages only.
    // A scrim id is optional; without it there are no series totals, so damage
    // stays at zero.
    if (Array.isArray(wantedGames)) {
      const ids = [...new Set(wantedGames)].filter(id => /^[a-f0-9-]{36}$/.test(String(id))).slice(0, 40)
      const { pages } = await fetchGamePages(ids)

      let debug = null
      if (wantedScrim && /^\d+$/.test(String(wantedScrim))) {
        const totals = await leafFetch(`/scrims/${wantedScrim}/players`)
        const diag = {}
        const seriesDamage = totals.ok && !totals.challenged ? parseSeriesDamage(totals.text, diag) : {}
        applySeriesDamage(pages, seriesDamage)
        debug = {
          ok: totals.ok,
          challenged: totals.challenged,
          bytes: totals.text.length,
          players: Object.keys(seriesDamage).length,
          diag,
        }
      }

      return NextResponse.json({ games: ids.map(id => ({ gameId: id, teams: pages.get(id) || null })), debug })
    }

    if (typeof scrimUrl !== 'string') {
      return NextResponse.json({ error: 'Invalid scrim URL' }, { status: 400 })
    }

    // Supports: https://leafapp.co/scrims/8440 or https://leafapp.co/scrims/8440/matches
    const scrimMatch = scrimUrl.match(/leafapp\.co\/scrims\/(\d+)/)
    if (!scrimMatch) {
      return NextResponse.json({ error: 'Invalid scrim URL' }, { status: 400 })
    }

    const scrimId = scrimMatch[1]

    const matches = await leafFetch(`/scrims/${scrimId}/matches`)
    if (matches.challenged) {
      return NextResponse.json({ error: 'Leaf is blocking automated access to this scrim page right now. Please try again later or ask an admin to enter the result manually.' }, { status: 502 })
    }
    if (!matches.ok) {
      return NextResponse.json({ error: 'Failed to fetch scrim page' }, { status: 500 })
    }
    const html = matches.text

    const gameIdRegex = /href="https:\/\/leafapp\.co\/game\/([a-f0-9-]{36})"/g
    const gameIds = []
    let match
    while ((match = gameIdRegex.exec(html)) !== null) {
      if (!gameIds.includes(match[1])) gameIds.push(match[1])
    }
    if (gameIds.length === 0) {
      return NextResponse.json({
        error: `No games found in scrim (html ${html.length} bytes)`,
      }, { status: 400 })
    }

    // Series totals carry the damage figures; the game pages do not.
    const totals = await leafFetch(`/scrims/${scrimId}/players`)
    const seriesDamage = totals.ok && !totals.challenged ? parseSeriesDamage(totals.text) : {}

    const { pages: gamePages, failed } = await fetchGamePages(gameIds)
    // Shares are worked out across the whole series, so this cannot happen
    // page by page.
    applySeriesDamage(gamePages, seriesDamage)
    const deferStats = failed.length === gameIds.length

    const mergedGames = parseMatchesPage(html, gamePages)
    if (mergedGames.length === 0) {
      return NextResponse.json({
        error: `Failed to parse any game data (${gameIds.length} ids, html ${html.length} bytes)`,
      }, { status: 500 })
    }

    const withPlayers = mergedGames.filter(g => g.players.length > 0).length
    const statsUnavailable = withPlayers === 0
    const statsPartial = withPlayers > 0 && withPlayers < mergedGames.length

    console.warn(`[leaf] scrim ${scrimId}: game pages readable for ${withPlayers}/${mergedGames.length} games${deferStats ? ' (all blocked, stats deferred)' : ''}`)

    // Filter out void games (0-0, very short games, orphan crashed games)
    const validGames = mergedGames.filter(g => {
      const totalKills = g.players.reduce((sum, p) => sum + p.kills, 0)
      const hasActivity = totalKills > 0 || g.winnerScore > 0 || g.loserScore > 0 || g.players.length > 0
      const hasResult = g.isTie || (g.winningGamertags && g.winningGamertags.length > 0) || g.winnerScore > 0
      return hasActivity && hasResult
    })

    if (validGames.length === 0) {
      return NextResponse.json({
        error: `No valid games found after filtering (${gameIds.length} ids, ${mergedGames.length} parsed, ${withPlayers} with stats, html ${html.length} bytes)`,
        debug: mergedGames.map(g => ({ map: g.map, variant: g.variant, a: g.winnerScore, b: g.loserScore, w: g.winningGamertags?.length ?? 0, p: g.players.length, k: g.players.reduce((s, p) => s + p.kills, 0) })),
      }, { status: 400 })
    }

    // Identify the two rosters from a game that has a clear winner. A tie has
    // no winners, so it is only used if nothing else is available.
    const gameWithWinners = validGames.find(g =>
      !g.isTie && g.winningGamertags?.length > 0 && g.losingGamertags?.length > 0
    ) || validGames.find(g => !g.isTie) || validGames[0]

    const teamAGamertags = gameWithWinners.winningGamertags || []
    const teamBGamertags = gameWithWinners.losingGamertags || []
    const teamALower = teamAGamertags.map(t => t.toLowerCase())

    const gamesWithTeams = validGames.map(game => {
      const gameWinners = game.winningGamertags || []
      const teamAWon = !game.isTie && gameWinners.some(gt => teamALower.includes(gt.toLowerCase()))

      return {
        ...game,
        team0Score: game.isTie ? game.winnerScore : (teamAWon ? game.winnerScore : game.loserScore),
        team1Score: game.isTie ? game.loserScore : (teamAWon ? game.loserScore : game.winnerScore),
        teamAWon,
        players: game.players.map(p => ({
          ...p,
          haloTeam: teamALower.includes(p.gamertag.toLowerCase()) ? 'TeamA' : 'TeamB'
        }))
      }
    })

    const team0Wins = gamesWithTeams.filter(g => g.teamAWon && !g.isTie).length
    const team1Wins = gamesWithTeams.filter(g => !g.teamAWon && !g.isTie).length

    return NextResponse.json({
      scrimId,
      games: gamesWithTeams,
      team0Gamertags: teamAGamertags,
      team1Gamertags: teamBGamertags,
      team0Wins,
      team1Wins,
      statsUnavailable,
      statsPartial,
      deferStats,
      pendingGameIds: deferStats ? failed : [],
    })

  } catch (error) {
    console.error('Leaf API error:', error)
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
}

// Series damage per player from the scrim players tab. Columns are found by
// their header text, not a fixed position, so a wrapped row or an extra cell
// cannot shift the read.
function parseSeriesDamage(html, diag = {}) {
  const out = {}
  const start = html.indexOf('Dmg. Dealt')
  if (start === -1) { diag.reason = 'header text not found'; return out }

  const tableStart = html.lastIndexOf('<table', start)
  const tableEnd = html.indexOf('</table>', tableStart)
  if (tableStart === -1 || tableEnd === -1) { diag.reason = 'table bounds'; return out }
  const table = html.slice(tableStart, tableEnd)

  const rows = table.split(/<tr\b/).slice(1)
  const headerRow = rows.shift() || ''

  // Splitting on "<th"/"<td" leaves the rest of the tag in front of the value,
  // so everything up to and including the first ">" is discarded first.
  const clean = cell => cell
    .replace(/^[^>]*>/, ' ')
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()

  const headers = headerRow.split(/<th\b/).slice(1).map(h => clean(h).toLowerCase())
  const damageIdx = headers.findIndex(h => h.includes('dmg. dealt'))
  const takenIdx = headers.findIndex(h => h.includes('dmg. taken'))
  diag.headers = headers
  diag.damageIdx = damageIdx
  diag.takenIdx = takenIdx
  diag.rows = rows.length
  if (damageIdx === -1) { diag.reason = 'no damage column'; return out }

  for (const row of rows) {
    const tag = row.match(/href="https:\/\/leafapp\.co\/player\/[^"]*"[^>]*>\s*([^<]+?)\s*<\/a>/)
    if (!tag) continue
    const cells = row.split(/<td\b/).slice(1).map(c => clean(c.split('</td>')[0]))
    if (!diag.sample) diag.sample = cells

    const key = decodeEntities(tag[1]).toLowerCase()
    if (out[key]) continue
    out[key] = { damage: number(cells[damageIdx]), damageTaken: number(cells[takenIdx]) }
  }
  return out
}

// player_stats.damage is per game and the series view sums it, so a series
// total is shared out across the player's games by kill share. Totals are
// exact; individual games are an estimate.
function spreadDamage(players, seriesDamage) {
  for (const p of players) {
    const total = seriesDamage[p.gamertag.toLowerCase()]
    if (!total) continue
    const share = p.seriesKills > 0 ? p.kills / p.seriesKills : 0
    p.damage = Math.round(total.damage * share)
    p.damageTaken = Math.round(total.damageTaken * share)
  }
}

// Kill share has to be measured over the whole series. A single page only
// knows that game's kills, so a share worked out there is always 1 and every
// game would be handed the player's entire series damage.
function applySeriesDamage(pages, seriesDamage) {
  if (!seriesDamage || Object.keys(seriesDamage).length === 0) return

  const seriesKills = {}
  for (const teams of pages.values()) {
    for (const team of teams) {
      for (const p of team.players) {
        const key = p.gamertag.toLowerCase()
        seriesKills[key] = (seriesKills[key] || 0) + p.kills
      }
    }
  }

  for (const teams of pages.values()) {
    for (const team of teams) {
      for (const p of team.players) p.seriesKills = seriesKills[p.gamertag.toLowerCase()] || 0
      spreadDamage(team.players, seriesDamage)
    }
  }
}

// A game page carries the final score for each team in a message block above
// the panels:
//   <article class="message ... is-eagle"><strong>Eagle</strong>
//     <span class="is-pulled-right tag is-eagle">2</span>
// Each panel then has a table: Gamertag, K, D, A, KD, KDA, Accuracy, Score,
// Rank. Damage and shot counts are not on the page.
function parseGamePage(html) {
  const scores = {}
  for (const block of html.split(/<article class="message\b/).slice(1)) {
    const name = block.match(/<strong>([^<]+)<\/strong>/)
    const value = block.match(/class="[^"]*tag is-[a-z]+"[^>]*>\s*(\d+)\s*</)
    if (name && value) scores[decodeEntities(name[1]).trim().toLowerCase()] = parseInt(value[1]) || 0
  }

  const teams = []

  for (const chunk of html.split(/<article\b[^>]*class="[^"]*\bpanel\b[^"]*"[^>]*>/).slice(1)) {
    if (!/<table\b/.test(chunk)) continue
    const panel = chunk.split('</table>')[0]
    const heading = panel.match(/class="panel-heading"[^>]*>([\s\S]*?)<\/p>/)
    const headingText = heading
      ? decodeEntities(heading[1].replace(/<!--[\s\S]*?-->/g, '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' '))
      : ''
    if (headingText.toLowerCase() === 'players') continue

    const name = headingText.trim()
    const teamScore = scores[name.toLowerCase()] ?? 0

    const body = (panel.match(/<tbody[^>]*>([\s\S]*?)<\/tbody>/) || [])[1] || ''
    const players = []
    for (const row of body.split(/<tr\b[^>]*>/).slice(1)) {
      const tag = row.match(/href="https:\/\/leafapp\.co\/player\/[^"]*"[^>]*>\s*([^<]+?)\s*<\/a>/)
      if (!tag) continue

      // Values in column order: K, D, A, KD, KDA, Accuracy, Score, Rank
      const tokens = rowTokens(row)
      const kills = number(tokens[0])
      const accuracy = parseFloat(tokens[5]) || 0

      players.push({
        gamertag: decodeEntities(tag[1]),
        kills,
        deaths: number(tokens[1]),
        assists: number(tokens[2]),
        // accuracy is a generated column from these two; kills <= landed <=
        // fired holds, and the ratio reproduces Leaf's figure exactly.
        shotsLanded: kills,
        shotsFired: accuracy > 0 ? Math.round(kills / (accuracy / 100)) : 0,
        damage: 0,
        damageTaken: 0,
      })
    }
    if (players.length) teams.push({ name, score: teamScore, players })
  }

  return teams.slice(0, 2)
}

async function loadGamePage(gameId) {
  try {
    const res = await leafFetch(`/game/${gameId}`)
    if (!res.ok || res.challenged) return null
    const teams = parseGamePage(res.text)
    if (teams.length !== 2) return null
    return teams
  } catch (err) {
    console.error(`[leaf] game page ${gameId}: ${err.message}`)
    return null
  }
}

async function fetchGamePages(gameIds) {
  const pages = new Map()
  const failed = []
  const [first, ...rest] = gameIds

  // One probe, alone, so the challenge is solved once and the cookie is warm
  // before anything else goes out.
  const probe = await loadGamePage(first)
  if (probe) pages.set(first, probe)
  else failed.push(first)

  if (pages.size === 0) {
    // Nothing got through. Walk the rest serially with a gap rather than
    // firing five at a blocked endpoint at once.
    for (const id of rest) {
      await sleep(400 + Math.random() * 400)
      const page = await loadGamePage(id)
      if (page) pages.set(id, page)
      else failed.push(id)
    }
    return { pages, failed }
  }

  let cursor = 0
  const worker = async () => {
    while (cursor < rest.length) {
      const id = rest[cursor++]
      const page = await loadGamePage(id)
      if (page) pages.set(id, page)
      else failed.push(id)
    }
  }
  await Promise.all(Array.from({ length: Math.min(3, rest.length) }, worker))

  return { pages, failed }
}

// Builds one game per card on the scrim matches page: map, mode, final score,
// and the winning side's gamertags. Where the game page was readable it also
// carries both rosters with kills, deaths, assists and accuracy.
function parseMatchesPage(html, gamePages = new Map()) {
  const chunks = html.split(/<article\b/).slice(1)
  const games = []

  for (const chunk of chunks) {
    const card = chunk.split('</article>')[0]
    const link = card.match(/href="https:\/\/leafapp\.co\/game\/([a-f0-9-]{36})"[^>]*>\s*([^<]+?)\s*<\/a>/)
    const score = card.match(/class="tag[^"]*"[^>]*>\s*(\d+)\s*-\s*(\d+)\s*</)
    if (!link) continue

    const variantMatch = card.match(/class="subtitle"[^>]*>\s*([^<]+?)\s*</)
    const durationMatch = card.match(/(\d+)\s*min,\s*(\d+)\s*secs/)
    const duration = durationMatch ? `${durationMatch[1]}:${durationMatch[2].padStart(2, '0')}` : null

    const winners = []
    const tipRegex = /data-tooltip="([^"]*)"/g
    let tip
    while ((tip = tipRegex.exec(card)) !== null) {
      const gt = decodeEntities(tip[1])
      if (gt && !winners.some(w => w.toLowerCase() === gt.toLowerCase())) winners.push(gt)
    }

    const page = gamePages.get(link[1])
    // A restarted map can come back with no scoreline on the card, and often no
    // winners either. The page still carries both, so fall back to it rather
    // than dropping the game along with its whole stat line.
    const cardA = score ? parseInt(score[1]) || 0 : (page?.[0]?.score ?? null)
    const cardB = score ? parseInt(score[2]) || 0 : (page?.[1]?.score ?? null)
    if (cardA === null || cardB === null) continue
    const isTie = cardA === cardB

    // Keep the card even without winners. The filter decides afterwards, and a
    // kept game with an empty roster still lets the captain pick the teams.
    if (isTie && !page) continue

    let players = []
    let winningGamertags = winners
    let losingGamertags = []

    // The card scoreline is authoritative; the page only supplies rosters.
    const winnerScore = Math.max(cardA, cardB)
    const loserScore = Math.min(cardA, cardB)

    if (page) {
      if (isTie) {
        players = page.flatMap(team => team.players.map(p => ({ ...p, won: false, teamScore: team.score })))
        winningGamertags = []
      } else {
        const winnersLower = winners.map(w => w.toLowerCase())
        let winningSide = page.findIndex(team => team.players.some(p => winnersLower.includes(p.gamertag.toLowerCase())))
        // Tooltips missing or unmatched: fall back to the card scoreline.
        if (winningSide === -1) winningSide = cardA > cardB ? 0 : 1
        const losingSide = winningSide === 0 ? 1 : 0

        winningGamertags = page[winningSide].players.map(p => p.gamertag)
        losingGamertags = page[losingSide].players.map(p => p.gamertag)
        players = [
          ...page[winningSide].players.map(p => ({ ...p, won: true, teamScore: page[winningSide].score || winnerScore })),
          ...page[losingSide].players.map(p => ({ ...p, won: false, teamScore: page[losingSide].score || loserScore })),
        ]
      }
    }

    games.push({
      matchId: link[1],
      map: decodeEntities(link[2]).replace(' - Ranked', ''),
      variant: variantMatch ? decodeEntities(variantMatch[1]) : 'Unknown',
      date: null,
      duration,
      winnerScore,
      loserScore,
      isTie,
      winningGamertags,
      losingGamertags,
      knownLosers: losingGamertags,
      players: deduplicatePlayers(players),
    })
  }

  if (games.length === 0) return games

  // Work out the two rosters from who won which game, then fill in each game's
  // losers. In a sweep the other team never appears as a winner, so their
  // roster can only come from a game page; without one it stays empty and the
  // captain picks the opponent.
  const decisive = games.filter(g => !g.isTie)
  const first = decisive.find(g => g.winningGamertags.length) || games[0]
  const teamA = first.winningGamertags || []
  const teamALower = teamA.map(t => t.toLowerCase())

  const rostersOf = g => [
    ...(g.winningGamertags || []),
    ...(g.losingGamertags || []),
    ...g.players.map(p => p.gamertag),
  ]
  const isTeamA = g => rostersOf(g).some(t => teamALower.includes(t.toLowerCase()))

  const otherGame = decisive.find(g => !isTeamA(g))
  const teamB = otherGame
    ? otherGame.winningGamertags
    : (games.find(g => g.knownLosers?.length)?.knownLosers || [])

  games.forEach(g => {
    if (g.isTie) {
      g.losingGamertags = teamB
    } else {
      g.losingGamertags = isTeamA(g) ? teamB : teamA
    }
    delete g.knownLosers
  })

  return mergeRestartedGames(games, isTeamA, teamA, teamB)
}

// The score a mode is played to, where that is known. null means the game can
// end at different scores, so one result cannot be judged complete.
function winTarget(variant, map) {
  const v = String(variant || '').toLowerCase()
  if (v.includes('slayer')) return 50
  if (v.includes('strongholds')) return 250
  if (v.includes('oddball')) return 2
  const captures = v.match(/(\d+)\s*captures/)
  if (captures) return parseInt(captures[1])
  if (v.includes('ctf') || v.includes('capture the flag')) return String(map || '').toLowerCase() === 'aquarius' ? 5 : 3
  return null
}

// A map that was restarted shows up on Leaf as two or more games in a row on
// the same map and mode. They are one game of the series, so count them once:
//   - if one of them was played to the finish, the last finished one is the
//     result (the map was replayed from the start);
//   - otherwise they are parts of one game that carried the score over, so the
//     scores are added together.
// Either way the stats of every attempt belong to the series and are combined
// onto the game that survives, which is how Leaf totals them.
function mergeRestartedGames(games, isTeamA, teamA, teamB) {
  const merged = []
  let run = []

  const flush = () => {
    if (run.length === 0) return
    if (run.length === 1) { merged.push(run[0]); run = []; return }

    const carried = {}
    const source = {}
    for (const g of run) {
      for (const p of g.players || []) {
        const key = p.gamertag.toLowerCase()
        if (!carried[key]) {
          carried[key] = { kills: 0, deaths: 0, assists: 0, shotsFired: 0, shotsLanded: 0, damage: 0, damageTaken: 0 }
          source[key] = p
        }
        const c = carried[key]
        c.kills += p.kills || 0
        c.deaths += p.deaths || 0
        c.assists += p.assists || 0
        c.shotsFired += p.shotsFired || 0
        c.shotsLanded += p.shotsLanded || 0
        c.damage += p.damage || 0
        c.damageTaken += p.damageTaken || 0
      }
    }

    const withCarried = game => {
      const seen = new Set()
      for (const p of game.players || []) {
        const key = p.gamertag.toLowerCase()
        seen.add(key)
        const c = carried[key]
        if (!c) continue
        Object.assign(p, c)
      }
      // A player who only appears in a discarded attempt still belongs to the
      // game, so add them back with their combined line.
      for (const [key, c] of Object.entries(carried)) {
        if (seen.has(key)) continue
        game.players.push({ ...source[key], ...c })
      }
      return game
    }

    const target = winTarget(run[0].variant, run[0].map)
    const finished = target === null ? [] : run.filter(g => g.winnerScore >= target)
    if (finished.length > 0) {
      merged.push(withCarried(finished[finished.length - 1]))
    } else {
      let a = 0
      let b = 0
      for (const g of run) {
        const aWon = isTeamA(g)
        a += aWon ? g.winnerScore : g.loserScore
        b += aWon ? g.loserScore : g.winnerScore
      }
      const last = run[run.length - 1]
      const aWins = a === b ? isTeamA(last) : a > b
      merged.push(withCarried({
        ...last,
        isTie: a === b,
        winnerScore: Math.max(a, b),
        loserScore: Math.min(a, b),
        winningGamertags: aWins ? teamA : teamB,
        losingGamertags: aWins ? teamB : teamA,
      }))
    }
    console.warn(`[leaf] counted ${run.length} games of ${run[0].variant} on ${run[0].map} as one restarted game`)
    run = []
  }

  for (const game of games) {
    const previous = run[run.length - 1]
    const sameMapAndMode = previous &&
      previous.map.toLowerCase() === game.map.toLowerCase() &&
      previous.variant.toLowerCase() === game.variant.toLowerCase()
    if (!sameMapAndMode) flush()
    run.push(game)
  }
  flush()
  return merged
}

// Remove duplicate players with identical stats (handles gamertag changes)
function deduplicatePlayers(players) {
  const seen = new Map()

  players.forEach(player => {
    if (!player.gamertag) return
    // Damage and shot counts are part of the key so two genuinely different
    // players are not collapsed just because a merged game gave them the same
    // kills, deaths and assists.
    const statsKey = `${player.kills}-${player.deaths}-${player.assists}-${player.damage}-${player.shotsFired}`
    if (seen.has(statsKey)) {
      const existing = seen.get(statsKey)
      if (existing.gamertag.toLowerCase() !== player.gamertag.toLowerCase()) return
    }
    seen.set(player.gamertag.toLowerCase(), player)
  })

  return Array.from(seen.values())
}