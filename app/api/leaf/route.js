import { NextResponse } from 'next/server'

export async function POST(request) {
  try {
    const { scrimUrl, gameIds: wantedGames } = await request.json()

    // Stat lines for games already in the league (used to fill in series that
    // were recorded while Leaf's stats were unreadable). Reads game pages only.
    if (Array.isArray(wantedGames)) {
      const ids = [...new Set(wantedGames)].filter(id => /^[a-f0-9-]{36}$/.test(String(id))).slice(0, 40)
      const pages = await fetchGamePages(ids)
      return NextResponse.json({ games: ids.map(id => ({ gameId: id, teams: pages.get(id) || null })) })
    }

    if (typeof scrimUrl !== 'string') {
      return NextResponse.json({ error: 'Invalid scrim URL' }, { status: 400 })
    }

    // Extract scrim ID from URL
    // Supports: https://leafapp.co/scrims/8440 or https://leafapp.co/scrims/8440/matches
    const scrimMatch = scrimUrl.match(/leafapp\.co\/scrims\/(\d+)/)
    if (!scrimMatch) {
      return NextResponse.json({ error: 'Invalid scrim URL' }, { status: 400 })
    }
    
    const scrimId = scrimMatch[1]
    const matchesUrl = `https://leafapp.co/scrims/${scrimId}/matches`
    
    // Fetch the matches page
    const matchesResponse = await fetch(matchesUrl)
    if (!matchesResponse.ok) {
      return NextResponse.json({ error: 'Failed to fetch scrim page' }, { status: 500 })
    }
    
    const html = await matchesResponse.text()

    if (isBotChallenge(html)) {
      return NextResponse.json({ error: 'Leaf is blocking automated access to this scrim page right now. Please try again later or ask an admin to enter the result manually.' }, { status: 502 })
    }
    
    // Extract game IDs from the HTML
    // Pattern: <a href="https://leafapp.co/game/{uuid}">
    const gameIdRegex = /href="https:\/\/leafapp\.co\/game\/([a-f0-9-]{36})"/g
    const gameIds = []
    let match
    while ((match = gameIdRegex.exec(html)) !== null) {
      if (!gameIds.includes(match[1])) {
        gameIds.push(match[1])
      }
    }
    
    if (gameIds.length === 0) {
      return NextResponse.json({ error: 'No games found in scrim' }, { status: 400 })
    }
    
    // Fetch CSV for each game
    const allGames = []
    let blockedCsvCount = 0
    
    for (const gameId of gameIds) {
      const csvUrl = `https://leafapp.co/game/${gameId}/csv`
      const csvResponse = await fetch(csvUrl)
      
      if (!csvResponse.ok) {
        console.error(`Failed to fetch CSV for game ${gameId}`)
        continue
      }
      
      const csvText = await csvResponse.text()
      // Leaf now serves an anti-bot challenge page (HTML, status 200) instead of the CSV
      if (isBotChallenge(csvText)) {
        blockedCsvCount++
        continue
      }
      const gameData = parseLeafCsv(csvText, gameId)
      if (gameData) {
        allGames.push(gameData)
      }
    }
    
    // If any per-game CSV was blocked, fall back to the scrim matches page itself,
    // which lists map, mode, score and the winning team's gamertags for every game.
    // Per-player stats are not available in this mode.
    let statsUnavailable = false
    let statsPartial = false
    let mergedGames
    if (blockedCsvCount > 0 || allGames.length === 0) {
      // The game pages list both rosters with kills, deaths and assists. Read
      // them where Leaf serves them; a page that comes back as the bot check
      // is left alone.
      const gamePages = await fetchGamePages(gameIds)
      const fallbackGames = parseMatchesPage(html, gamePages)
      if (fallbackGames.length === 0) {
        if (blockedCsvCount > 0) {
          console.error(`[leaf] scrim ${scrimId}: ${blockedCsvCount}/${gameIds.length} game CSVs blocked by bot challenge and matches page could not be parsed`)
          return NextResponse.json({ error: 'Leaf is blocking automated access to game data and the scrim page could not be read. Please ask an admin to enter the result manually.' }, { status: 502 })
        }
        return NextResponse.json({ error: 'Failed to parse any game data' }, { status: 500 })
      }
      const withPlayers = fallbackGames.filter(g => g.players.length > 0).length
      console.warn(`[leaf] scrim ${scrimId}: ${blockedCsvCount}/${gameIds.length} game CSVs blocked by bot challenge - using matches page; game pages readable for ${withPlayers}/${fallbackGames.length} games`)
      statsPartial = withPlayers === fallbackGames.length
      statsUnavailable = !statsPartial
      mergedGames = fallbackGames
    } else {
      // Merge split games (same map + variant where kills don't add up correctly)
      mergedGames = mergeSplitGames(allGames)
    }
    
    // Filter out void games (0-0, very short games, or orphan crashed games)
    const validGames = mergedGames.filter(g => {
      const totalKills = g.players.reduce((sum, p) => sum + p.kills, 0)
      const hasActivity = totalKills > 0 || g.winnerScore > 0 || g.loserScore > 0
      const hasResult = g.winningGamertags && g.winningGamertags.length > 0
      return hasActivity && hasResult
    })
    
    if (validGames.length === 0) {
      return NextResponse.json({ error: 'No valid games found after filtering' }, { status: 400 })
    }
    
    // Identify teams from a game that has clear winners (not incomplete/merged games)
    // Find a game where winningGamertags has players
    const gameWithWinners = validGames.find(g => 
      g.winningGamertags && g.winningGamertags.length > 0 && 
      g.losingGamertags && g.losingGamertags.length > 0
    ) || validGames[0]
    
    const teamAGamertags = gameWithWinners.winningGamertags || []
    const teamBGamertags = gameWithWinners.losingGamertags || []
    
    // Process games to track which team won each
    const gamesWithTeams = validGames.map(game => {
      // Check if game's winners match Team A
      const gameWinners = game.winningGamertags || []
      const teamAWon = gameWinners.some(gt => 
        teamAGamertags.map(t => t.toLowerCase()).includes(gt.toLowerCase())
      )
      
      return {
        ...game,
        team0Score: teamAWon ? game.winnerScore : game.loserScore,
        team1Score: teamAWon ? game.loserScore : game.winnerScore,
        teamAWon,
        players: game.players.map(p => ({
          ...p,
          haloTeam: teamAGamertags.map(t => t.toLowerCase()).includes(p.gamertag.toLowerCase()) ? 'TeamA' : 'TeamB'
        }))
      }
    })
    
    // Count series wins (exclude tied games)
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
    })
    
  } catch (error) {
    console.error('Leaf API error:', error)
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
}

// Leaf sits behind an anti-bot challenge (Anubis) that returns an HTML page with status 200
function isBotChallenge(text) {
  if (!text) return false
  const head = text.slice(0, 2000).toLowerCase()
  return (head.includes('<!doctype html') || head.includes('<html')) &&
    (head.includes('not a bot') || head.includes('anubis'))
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

// Build game results from the scrim matches page: one card per game with
// map, mode, final score and the winning team's gamertags (emblem tooltips).
function parseMatchesPage(html, gamePages = new Map()) {
  const chunks = html.split(/<article\b/).slice(1)
  const games = []

  for (const chunk of chunks) {
    const card = chunk.split('</article>')[0]
    const link = card.match(/href="https:\/\/leafapp\.co\/game\/([a-f0-9-]{36})"[^>]*>\s*([^<]+?)\s*<\/a>/)
    const score = card.match(/class="tag[^"]*"[^>]*>\s*(\d+)\s*-\s*(\d+)\s*</)
    if (!link || !score) continue

    const variantMatch = card.match(/class="subtitle"[^>]*>\s*([^<]+?)\s*</)
    const winners = []
    const tipRegex = /data-tooltip="([^"]*)"/g
    let tip
    while ((tip = tipRegex.exec(card)) !== null) {
      const gt = decodeEntities(tip[1])
      if (gt && !winners.some(w => w.toLowerCase() === gt.toLowerCase())) winners.push(gt)
    }

    const a = parseInt(score[1]) || 0
    const b = parseInt(score[2]) || 0
    // A level score or no listed winners means we cannot tell who won - skip rather than guess
    if (a === b || winners.length === 0) continue

    // Both rosters and K/D/A, when the game page could be read. The winning
    // side is the roster that contains the winners shown on the card.
    const page = gamePages.get(link[1])
    const winnersLower = winners.map(w => w.toLowerCase())
    const winningSide = page ? page.findIndex(team => team.players.some(p => winnersLower.includes(p.gamertag.toLowerCase()))) : -1
    const losingSide = winningSide === -1 ? -1 : page.findIndex((team, i) => i !== winningSide)
    const players = winningSide === -1 || losingSide === -1 ? [] : [
      ...page[winningSide].players.map(p => ({ ...p, won: true, teamScore: Math.max(a, b) })),
      ...page[losingSide].players.map(p => ({ ...p, won: false, teamScore: Math.min(a, b) })),
    ]

    games.push({
      matchId: link[1],
      map: decodeEntities(link[2]).replace(' - Ranked', ''),
      variant: variantMatch ? decodeEntities(variantMatch[1]) : 'Unknown',
      date: null,
      duration: null,
      winnerScore: Math.max(a, b),
      loserScore: Math.min(a, b),
      winningGamertags: players.length ? page[winningSide].players.map(p => p.gamertag) : winners,
      losingGamertags: [],
      knownLosers: players.length ? page[losingSide].players.map(p => p.gamertag) : [],
      players,
    })
  }

  // Work out the two rosters from who won which game, then fill in each game's losers
  if (games.length === 0) return games
  const teamA = games[0].winningGamertags
  const teamALower = teamA.map(t => t.toLowerCase())
  const isTeamA = g => g.winningGamertags.some(gt => teamALower.includes(gt.toLowerCase()))
  const otherGame = games.find(g => !isTeamA(g))
  // In a sweep the other team never appears as a winner, so their roster can
  // only come from a game page. Without one it stays empty and the captain
  // picks the opponent.
  const teamB = otherGame ? otherGame.winningGamertags : (games.find(g => g.knownLosers.length)?.knownLosers || [])
  games.forEach(g => {
    g.losingGamertags = isTeamA(g) ? teamB : teamA
    delete g.knownLosers
  })

  return mergeRestartedGames(games, isTeamA, teamA, teamB)
}

// Reads each game's page on Leaf. Returns a Map of game id -> the two teams
// on it. A game whose page is missing, unreadable or replaced by the bot
// check is simply left out; nothing here tries to get past that check.
async function fetchGamePages(gameIds) {
  const pages = new Map()
  await Promise.all(gameIds.map(async (gameId) => {
    try {
      const response = await fetch(`https://leafapp.co/game/${gameId}`)
      if (!response.ok) return
      const html = await response.text()
      if (isBotChallenge(html)) return
      const teams = parseGamePage(html)
      if (teams.length === 2) pages.set(gameId, teams)
    } catch (err) {
      console.error(`[leaf] game page ${gameId}: ${err.message}`)
    }
  }))
  return pages
}

// A game page has one panel per team, each with a table:
// Gamertag, K, D, A, KD, KDA, Accuracy, Score, Rank.
// Damage and shot counts are not on the page (only in the CSV export).
function parseGamePage(html) {
  const teams = []
  for (const chunk of html.split(/<article\b[^>]*class="[^"]*\bpanel\b[^"]*"[^>]*>/).slice(1)) {
    // Player rows contain their own <article> elements, so cut at the end of
    // the table, not at the first closing </article>.
    if (!/<table\b/.test(chunk)) continue
    const panel = chunk.split('</table>')[0]
    const heading = panel.match(/class="panel-heading"[^>]*>([\s\S]*?)<\/p>/)
    const name = heading ? decodeEntities(heading[1].replace(/<!--[\s\S]*?-->/g, '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ')) : ''
    const body = (panel.match(/<tbody[^>]*>([\s\S]*?)<\/tbody>/) || [])[1] || ''
    const players = []
    for (const row of body.split(/<tr\b[^>]*>/).slice(1)) {
      const tag = row.match(/href="https:\/\/leafapp\.co\/player\/[^"]*"[^>]*>\s*([^<]+?)\s*<\/a>/)
      if (!tag) continue
      const cells = row.split(/<td\b[^>]*>/).slice(1).map(cell =>
        cell.split('</td>')[0].replace(/<!--[\s\S]*?-->/g, '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim())
      // cells[0] is the gamertag cell; the numbers follow it in column order.
      const number = (i) => parseInt(String(cells[i] || '').replace(/,/g, '')) || 0
      players.push({
        gamertag: decodeEntities(tag[1]),
        kills: number(1),
        deaths: number(2),
        assists: number(3),
        damage: 0,
        damageTaken: 0,
        shotsFired: 0,
        shotsLanded: 0,
      })
    }
    // Some pages have a third, untitled-team panel headed "Players" that
    // repeats a player under an old gamertag. Only the two team panels count.
    if (players.length && name.toLowerCase() !== 'players') teams.push({ name, players })
  }
  return teams
}

// The score a mode is played to, where that is known. null means the game
// can end at different scores, so one result cannot be judged complete.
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

// A map that was restarted shows up on Leaf as two (or more) games in a row
// on the same map and mode. They are one game of the series, so count them
// once:
//   - if one of them was played to the finish, the last finished one is the
//     result (the map was replayed from the start);
//   - otherwise they are parts of one game that carried the score over, so
//     the scores are added together.
function mergeRestartedGames(games, isTeamA, teamA, teamB) {
  const merged = []
  let run = []

  const flush = () => {
    if (run.length === 0) return
    if (run.length === 1) { merged.push(run[0]); run = []; return }

    const target = winTarget(run[0].variant, run[0].map)
    const finished = target === null ? [] : run.filter(g => g.winnerScore >= target)
    if (finished.length > 0) {
      merged.push(finished[finished.length - 1])
    } else {
      let a = 0
      let b = 0
      for (const g of run) {
        const aWon = isTeamA(g)
        a += aWon ? g.winnerScore : g.loserScore
        b += aWon ? g.loserScore : g.winnerScore
      }
      const last = run[run.length - 1]
      // Level on the combined score: the part played last decides it.
      const aWins = a === b ? isTeamA(last) : a > b
      merged.push({
        ...last,
        winnerScore: Math.max(a, b),
        loserScore: Math.min(a, b),
        winningGamertags: aWins ? teamA : teamB,
        losingGamertags: aWins ? teamB : teamA,
      })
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

function mergeSplitGames(games) {
  // Group games by map + variant
  const gamesByMapVariant = {}
  
  games.forEach(game => {
    const key = `${game.map.toLowerCase()}_${game.variant.toLowerCase()}`
    if (!gamesByMapVariant[key]) {
      gamesByMapVariant[key] = []
    }
    gamesByMapVariant[key].push(game)
  })
  
  const mergedGames = []
  
  for (const key of Object.keys(gamesByMapVariant)) {
    const gamesGroup = gamesByMapVariant[key]
    
    if (gamesGroup.length === 1) {
      // Only one game of this type, keep as is
      mergedGames.push(gamesGroup[0])
    } else if (gamesGroup.length >= 2) {
      // Multiple games of same map+variant - check if they need merging
      const variant = gamesGroup[0].variant.toLowerCase()
      const isSlayer = variant.includes('slayer')
      const isOddball = variant.includes('oddball')
      
      if (isSlayer) {
        // For Slayer, check if total kills across all fragments equals ~50
        const totalKillsAllGames = gamesGroup.reduce((sum, g) => {
          return sum + g.players.reduce((s, p) => s + p.kills, 0)
        }, 0)
        
        // Check if any single game has ~50 kills (complete game)
        const hasCompleteGame = gamesGroup.some(g => {
          const gameKills = g.players.reduce((s, p) => s + p.kills, 0)
          return gameKills >= 45 // Allow some tolerance
        })
        
        if (hasCompleteGame) {
          // Keep only complete games, discard fragments
          gamesGroup.forEach(g => {
            const gameKills = g.players.reduce((s, p) => s + p.kills, 0)
            if (gameKills >= 45) {
              mergedGames.push(g)
            }
          })
        } else if (totalKillsAllGames >= 45 && totalKillsAllGames <= 110) {
          // Looks like split games that need merging
          const merged = mergeGameStats(gamesGroup)
          mergedGames.push(merged)
        } else {
          // Unclear situation, keep all
          mergedGames.push(...gamesGroup)
        }
      } else if (isOddball) {
        // For Oddball, check if games need merging
        // Leaf reports various score formats - we detect incomplete games by:
        // 1. Having multiple games on same map+variant
        // 2. Neither team has a clearly "complete" score
        
        // If we have 2+ Oddball games on same map, likely a restart - merge them
        if (gamesGroup.length >= 2) {
          const merged = mergeOddballGames(gamesGroup)
          mergedGames.push(merged)
        } else {
          // Single game, keep as-is
          mergedGames.push(gamesGroup[0])
        }
      } else if (variant.includes('king') || variant.includes('koth')) {
        // For King of the Hill, same logic as Oddball - merge if 2+ games on same map
        if (gamesGroup.length >= 2) {
          const merged = mergeOddballGames(gamesGroup)
          mergedGames.push(merged)
        } else {
          mergedGames.push(gamesGroup[0])
        }
      } else {
        // For other objective modes (CTF, Strongholds, KotH), check for 0-0 games (restarts)
        const validObjectiveGames = gamesGroup.filter(g => 
          g.winnerScore > 0 || g.loserScore > 0
        )
        
        if (validObjectiveGames.length === 1) {
          mergedGames.push(validObjectiveGames[0])
        } else if (validObjectiveGames.length > 1) {
          // Multiple valid objective games - might need merging
          // Check if players have very low stats suggesting incomplete games
          const totalKills = validObjectiveGames.reduce((sum, g) => {
            return sum + g.players.reduce((s, p) => s + p.kills, 0)
          }, 0)
          
          const avgKillsPerGame = totalKills / validObjectiveGames.length
          
          // If avg kills per game is suspiciously low, merge them
          if (avgKillsPerGame < 30 && validObjectiveGames.length === 2) {
            const merged = mergeGameStats(validObjectiveGames)
            mergedGames.push(merged)
          } else {
            mergedGames.push(...validObjectiveGames)
          }
        }
      }
    }
  }
  
  return mergedGames
}

function mergeGameStats(games) {
  // Merge multiple game fragments into one
  const base = { ...games[0] }
  
  // Combine match IDs
  base.matchId = games.map(g => g.matchId).join('_merged_')
  
  // Determine overall winner by checking who won more fragments or has higher total score
  let teamAScore = 0
  let teamBScore = 0
  
  games.forEach(g => {
    teamAScore += g.winnerScore
    teamBScore += g.loserScore
  })
  
  // Build merged player stats
  const playerStatsMap = {}
  
  games.forEach(game => {
    game.players.forEach(player => {
      const key = player.gamertag.toLowerCase()
      if (!playerStatsMap[key]) {
        playerStatsMap[key] = {
          gamertag: player.gamertag,
          won: player.won,
          kills: 0,
          deaths: 0,
          assists: 0,
          damage: 0,
          damageTaken: 0,
          shotsFired: 0,
          shotsLanded: 0,
        }
      }
      playerStatsMap[key].kills += player.kills
      playerStatsMap[key].deaths += player.deaths
      playerStatsMap[key].assists += player.assists
      playerStatsMap[key].damage += player.damage
      playerStatsMap[key].damageTaken += player.damageTaken
      playerStatsMap[key].shotsFired += player.shotsFired
      playerStatsMap[key].shotsLanded += player.shotsLanded
    })
  })
  
  base.players = Object.values(playerStatsMap)
  
  // Determine winner based on merged stats
  const winningPlayers = base.players.filter(p => 
    games[0].winningGamertags.map(g => g.toLowerCase()).includes(p.gamertag.toLowerCase())
  )
  const losingPlayers = base.players.filter(p => 
    games[0].losingGamertags.map(g => g.toLowerCase()).includes(p.gamertag.toLowerCase())
  )
  
  const winningKills = winningPlayers.reduce((s, p) => s + p.kills, 0)
  const losingKills = losingPlayers.reduce((s, p) => s + p.kills, 0)
  
  // For slayer, winner is whoever has more kills
  if (base.variant.toLowerCase().includes('slayer')) {
    if (winningKills >= losingKills) {
      base.winnerScore = winningKills
      base.loserScore = losingKills
    } else {
      // Swap winners/losers
      base.winnerScore = losingKills
      base.loserScore = winningKills
      base.winningGamertags = games[0].losingGamertags
      base.losingGamertags = games[0].winningGamertags
      base.players.forEach(p => {
        p.won = !p.won
      })
    }
  } else {
    base.winnerScore = teamAScore
    base.loserScore = teamBScore
  }
  
  // Sum durations
  const totalSeconds = games.reduce((sum, g) => {
    const parts = g.duration.split(':')
    return sum + (parseInt(parts[0]) * 60) + parseInt(parts[1])
  }, 0)
  base.duration = `${Math.floor(totalSeconds / 60)}:${String(totalSeconds % 60).padStart(2, '0')}`
  
  return base
}

function mergeOddballGames(games) {
  // Merge Oddball/KotH restart fragments into one game.
  //
  // KEY RULE: In round-based modes, the winner CANNOT be determined by points.
  // A team can have MORE cumulative ball time / hill time and still LOSE on rounds.
  // The only reliable truth is the Outcome field of the last COMPLETED fragment:
  // the continuation game is played until the true match winner is decided, and
  // the API records that team as Win.
  //
  // Crashed fragments have all players Outcome=Left (no winners) OR record the
  // team that was ahead at crash time - either way the LAST completed fragment
  // reflects the final result.
  
  // Sort fragments chronologically (Leaf page order is not reliable)
  const sorted = [...games].sort((a, b) => new Date(a.date || 0) - new Date(b.date || 0))
  
  // The deciding fragment: the LAST one with actual Win/Loss outcomes
  const decidingGame = [...sorted].reverse().find(g => 
    g.winningGamertags && g.winningGamertags.length > 0
  )
  
  // If no fragment has winners (all crashed, never continued), return last as-is
  // - it will be dropped by the validGames filter
  if (!decidingGame) {
    return sorted[sorted.length - 1]
  }
  
  const base = { 
    ...decidingGame,
    players: [] // Clear players, we'll rebuild
  }
  
  // Combine match IDs (chronological order)
  base.matchId = sorted.map(g => g.matchId).join('_merged_')
  
  // Winner = deciding game's winner. Full stop. No point comparison.
  base.winningGamertags = decidingGame.winningGamertags
  base.losingGamertags = decidingGame.losingGamertags
  base.isTie = false
  
  const teamARoster = decidingGame.winningGamertags.map(g => g.toLowerCase())
  const teamBRoster = decidingGame.losingGamertags.map(g => g.toLowerCase())
  
  // Sum each team's points across fragments using per-player teamScore
  // (a crashed fragment has two team scores among the Left players - attribute
  // them correctly via roster membership)
  let teamAPoints = 0
  let teamBPoints = 0
  sorted.forEach(g => {
    const aPlayer = g.players.find(p => teamARoster.includes(p.gamertag.toLowerCase()))
    const bPlayer = g.players.find(p => teamBRoster.includes(p.gamertag.toLowerCase()))
    if (aPlayer && aPlayer.teamScore) teamAPoints += aPlayer.teamScore
    if (bPlayer && bPlayer.teamScore) teamBPoints += bPlayer.teamScore
  })
  
  // Fallback if teamScore wasn't available: use game-level scores
  if (teamAPoints === 0 && teamBPoints === 0) {
    sorted.forEach(g => {
      teamAPoints += g.winnerScore
      teamBPoints += g.loserScore
    })
  }
  
  // Winner's points may be LOWER than loser's - that's authentic Oddball
  base.winnerScore = teamAPoints
  base.loserScore = teamBPoints
  
  // Build merged player stats across ALL fragments (including crashed ones -
  // those kills/deaths happened and count)
  const playerStatsMap = {}
  
  sorted.forEach(game => {
    game.players.forEach(player => {
      const key = player.gamertag.toLowerCase()
      if (!playerStatsMap[key]) {
        playerStatsMap[key] = {
          gamertag: player.gamertag,
          won: false,
          kills: 0,
          deaths: 0,
          assists: 0,
          damage: 0,
          damageTaken: 0,
          shotsFired: 0,
          shotsLanded: 0,
        }
      }
      playerStatsMap[key].kills += player.kills
      playerStatsMap[key].deaths += player.deaths
      playerStatsMap[key].assists += player.assists
      playerStatsMap[key].damage += player.damage
      playerStatsMap[key].damageTaken += player.damageTaken
      playerStatsMap[key].shotsFired += player.shotsFired
      playerStatsMap[key].shotsLanded += player.shotsLanded
    })
  })
  
  // Set won status from the deciding game's winners
  Object.values(playerStatsMap).forEach(p => {
    p.won = teamARoster.includes(p.gamertag.toLowerCase())
  })
  
  base.players = Object.values(playerStatsMap)
  
  // Sum durations
  const totalSeconds = sorted.reduce((sum, g) => {
    const parts = g.duration.split(':')
    return sum + (parseInt(parts[0]) * 60) + parseInt(parts[1])
  }, 0)
  base.duration = `${Math.floor(totalSeconds / 60)}:${String(totalSeconds % 60).padStart(2, '0')}`
  
  return base
}

function parseLeafCsv(csvText, gameId) {
  try {
    const lines = csvText.split('\n').filter(l => l.trim())
    if (lines.length < 2) return null
    
    const headers = lines[0].split(',').map(h => h.trim().replace(/"/g, ''))
    
    const rows = lines.slice(1).map(line => {
      const values = []
      let current = ''
      let inQuotes = false
      
      for (const char of line) {
        if (char === '"') {
          inQuotes = !inQuotes
        } else if (char === ',' && !inQuotes) {
          values.push(current.trim())
          current = ''
        } else {
          current += char
        }
      }
      values.push(current.trim())
      
      const obj = {}
      headers.forEach((h, i) => {
        obj[h] = values[i] || ''
      })
      return obj
    })
    
    if (rows.length === 0) return null
    
    const firstRow = rows[0]
    const map = firstRow.Map?.replace(' - Ranked', '') || 'Unknown'
    const category = firstRow.Category || 'Unknown'
    const lengthSeconds = parseInt(firstRow.LengthSeconds) || 0
    
    let winningPlayers = rows.filter(r => r.Outcome?.trim() === 'Win')
    let losingPlayers = rows.filter(r => {
      const outcome = r.Outcome?.trim()
      return outcome === 'Loss' || outcome === 'Left' || outcome === 'DNF'
    })

    // Fallback: if no 'Win' outcomes found (e.g. everyone recorded as Left/DNF by Leaf),
    // split players into two teams by TeamScore and infer winner from higher score.
    if (winningPlayers.length === 0 && rows.length >= 2) {
      const scores = [...new Set(rows.map(r => parseInt(r.TeamScore) || 0))]
      if (scores.length >= 2) {
        const highScore = Math.max(...scores)
        const lowScore = Math.min(...scores)
        winningPlayers = rows.filter(r => (parseInt(r.TeamScore) || 0) === highScore)
        losingPlayers  = rows.filter(r => (parseInt(r.TeamScore) || 0) === lowScore)
      }
    }

    const winnerScore = parseInt(winningPlayers[0]?.TeamScore) || 0
    const loserScore = parseInt(losingPlayers[0]?.TeamScore) || 0

    const allPlayers = [
        ...winningPlayers.map(p => ({
          gamertag: p.GamerTag || p.Gamertag || p.Player || '',
          won: true,
          kills: parseInt(p.Kills) || 0,
          deaths: parseInt(p.Deaths) || 0,
          assists: parseInt(p.Assists) || 0,
          damage: parseInt(p.DamageDone) || 0,
          damageTaken: parseInt(p.DamageTaken) || 0,
          shotsFired: parseInt(p.ShotsFired) || 0,
          shotsLanded: parseInt(p.ShotsLanded) || 0,
          teamScore: parseInt(p.TeamScore) || 0,
        })),
        ...losingPlayers.map(p => ({
          gamertag: p.GamerTag || p.Gamertag || p.Player || '',
          won: false,
          kills: parseInt(p.Kills) || 0,
          deaths: parseInt(p.Deaths) || 0,
          assists: parseInt(p.Assists) || 0,
          damage: parseInt(p.DamageDone) || 0,
          damageTaken: parseInt(p.DamageTaken) || 0,
          shotsFired: parseInt(p.ShotsFired) || 0,
          shotsLanded: parseInt(p.ShotsLanded) || 0,
          teamScore: parseInt(p.TeamScore) || 0,
        }))
      ]

    // Remove duplicate players (same stats = gamertag change)
    const dedupedPlayers = deduplicatePlayers(allPlayers)

    return {
      matchId: gameId,
      map,
      variant: category,
      date: firstRow.Date || null,
      duration: `${Math.floor(lengthSeconds / 60)}:${String(lengthSeconds % 60).padStart(2, '0')}`,
      winnerScore,
      loserScore,
      winningGamertags: winningPlayers.map(p => p.GamerTag || p.Gamertag || p.Player || '').filter(Boolean),
      losingGamertags: losingPlayers.map(p => p.GamerTag || p.Gamertag || p.Player || '').filter(Boolean),
      players: dedupedPlayers
    }
  } catch (e) {
    console.error('CSV parse error:', e)
    return null
  }
}

// Remove duplicate players with identical stats (handles gamertag changes)
// Only dedupes within the same game, not across merged games
function deduplicatePlayers(players) {
  const seen = new Map()
  
  players.forEach(player => {
    // Create a unique key from stats AND gamertag to prevent over-deduping
    // Only dedupe if BOTH gamertag is different AND stats are identical (gamertag change)
    const statsKey = `${player.kills}-${player.deaths}-${player.assists}-${player.damage}-${player.damageTaken}`
    
    // Check if we've seen these exact stats before
    if (seen.has(statsKey)) {
      // Only skip if gamertags are different (indicating same player, different name)
      const existing = seen.get(statsKey)
      if ((existing.gamertag || '').toLowerCase() !== (player.gamertag || '').toLowerCase()) {
        // Same stats, different name = duplicate player (gamertag change), skip
        return
      }
    }
    
    // Use gamertag as key to avoid removing legitimate players
    if (!player.gamertag) return
    seen.set(player.gamertag.toLowerCase(), player)
  })
  
  return Array.from(seen.values())
}
