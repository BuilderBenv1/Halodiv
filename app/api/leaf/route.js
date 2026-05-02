import { NextResponse } from 'next/server'

export async function POST(request) {
  try {
    const { scrimUrl } = await request.json()
    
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
    
    for (const gameId of gameIds) {
      const csvUrl = `https://leafapp.co/game/${gameId}/csv`
      const csvResponse = await fetch(csvUrl)
      
      if (!csvResponse.ok) {
        console.error(`Failed to fetch CSV for game ${gameId}`)
        continue
      }
      
      const csvText = await csvResponse.text()
      const gameData = parseLeafCsv(csvText, gameId)
      if (gameData) {
        allGames.push(gameData)
      }
    }
    
    if (allGames.length === 0) {
      return NextResponse.json({ error: 'Failed to parse any game data' }, { status: 500 })
    }
    
    // Merge split games (same map + variant where kills don't add up correctly)
    const mergedGames = mergeSplitGames(allGames)
    
    // Filter out void games (0-0 or very short games)
    const validGames = mergedGames.filter(g => {
      const totalKills = g.players.reduce((sum, p) => sum + p.kills, 0)
      // Keep game if it has kills OR has a non-zero score
      return totalKills > 0 || g.winnerScore > 0 || g.loserScore > 0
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
    })
    
  } catch (error) {
    console.error('Leaf API error:', error)
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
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
    if (winningKills === losingKills) {
      base.winnerScore = winningKills
      base.loserScore = losingKills
      base.isTie = true
    } else if (winningKills > losingKills) {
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
    if (teamAScore === teamBScore && (teamAScore > 0 || teamBScore > 0)) {
      base.isTie = true
    }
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
  // Merge multiple Oddball game fragments into one
  // Need to track scores by team across fragments
  // Don't shallow copy players - we'll build them fresh
  const base = { 
    ...games[0],
    players: [] // Clear players, we'll rebuild
  }
  
  // Combine match IDs
  base.matchId = games.map(g => g.matchId).join('_merged_')
  
  // Find the first game with actual winners to define Team A
  const gameWithWinners = games.find(g => g.winningGamertags && g.winningGamertags.length > 0) || games[0]
  const teamAGamertags = (gameWithWinners.winningGamertags || []).map(g => g.toLowerCase())
  
  // If we still have no team A gamertags, use players from first game's players list
  if (teamAGamertags.length === 0 && games[0].players && games[0].players.length > 0) {
    // Take first 4 players as Team A
    const halfPlayers = Math.ceil(games[0].players.length / 2)
    games[0].players.slice(0, halfPlayers).forEach(p => teamAGamertags.push(p.gamertag.toLowerCase()))
  }
  
  let teamAPoints = 0
  let teamBPoints = 0
  
  games.forEach(g => {
    // Check if the winners of this fragment are Team A
    const fragmentWinnersAreTeamA = g.winningGamertags.some(gt => 
      teamAGamertags.includes(gt.toLowerCase())
    )
    
    if (fragmentWinnersAreTeamA) {
      teamAPoints += g.winnerScore
      teamBPoints += g.loserScore
    } else {
      teamAPoints += g.loserScore
      teamBPoints += g.winnerScore
    }
  })
  
  // Build merged player stats
  const playerStatsMap = {}
  
  games.forEach(game => {
    game.players.forEach(player => {
      const key = player.gamertag.toLowerCase()
      if (!playerStatsMap[key]) {
        playerStatsMap[key] = {
          gamertag: player.gamertag,
          won: false, // Will set after determining winner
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
  
  // Determine winner - whoever has more points
  // If tied, mark as a draw (no winner)
  const isTie = teamAPoints === teamBPoints
  const teamAWon = teamAPoints > teamBPoints
  
  if (isTie) {
    // Tied game - use higher score as winner but mark specially
    base.winnerScore = teamAPoints
    base.loserScore = teamBPoints
    base.winningGamertags = [] // Empty = no winner (tie)
    base.losingGamertags = []
    base.isTie = true
  } else if (teamAWon) {
    base.winnerScore = teamAPoints
    base.loserScore = teamBPoints
    base.winningGamertags = gameWithWinners.winningGamertags || []
    base.losingGamertags = gameWithWinners.losingGamertags || []
  } else {
    base.winnerScore = teamBPoints
    base.loserScore = teamAPoints
    base.winningGamertags = gameWithWinners.losingGamertags || []
    base.losingGamertags = gameWithWinners.winningGamertags || []
  }
  
  // Set won status for players
  const winnerGTs = base.winningGamertags.map(g => g.toLowerCase())
  Object.values(playerStatsMap).forEach(p => {
    p.won = winnerGTs.includes(p.gamertag.toLowerCase())
  })
  
  base.players = Object.values(playerStatsMap)
  
  // Sum durations
  const totalSeconds = games.reduce((sum, g) => {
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
    
    const winningPlayers = rows.filter(r => r.Outcome === 'Win')
    const losingPlayers = rows.filter(r => r.Outcome === 'Loss')
    
    const winnerScore = parseInt(winningPlayers[0]?.TeamScore) || 0
    const loserScore = parseInt(losingPlayers[0]?.TeamScore) || 0
    
    const allPlayers = [
        ...winningPlayers.map(p => ({
          gamertag: p.Player,
          won: true,
          kills: parseInt(p.Kills) || 0,
          deaths: parseInt(p.Deaths) || 0,
          assists: parseInt(p.Assists) || 0,
          damage: parseInt(p.DamageDone) || 0,
          damageTaken: parseInt(p.DamageTaken) || 0,
          shotsFired: parseInt(p.ShotsFired) || 0,
          shotsLanded: parseInt(p.ShotsLanded) || 0,
        })),
        ...losingPlayers.map(p => ({
          gamertag: p.Player,
          won: false,
          kills: parseInt(p.Kills) || 0,
          deaths: parseInt(p.Deaths) || 0,
          assists: parseInt(p.Assists) || 0,
          damage: parseInt(p.DamageDone) || 0,
          damageTaken: parseInt(p.DamageTaken) || 0,
          shotsFired: parseInt(p.ShotsFired) || 0,
          shotsLanded: parseInt(p.ShotsLanded) || 0,
        }))
      ]
    
    // Remove duplicate players (same stats = gamertag change)
    const dedupedPlayers = deduplicatePlayers(allPlayers)
    
    return {
      matchId: gameId,
      map,
      variant: category,
      duration: `${Math.floor(lengthSeconds / 60)}:${String(lengthSeconds % 60).padStart(2, '0')}`,
      winnerScore,
      loserScore,
      winningGamertags: winningPlayers.map(p => p.Player),
      losingGamertags: losingPlayers.map(p => p.Player),
      players: dedupedPlayers,
      isTie: winnerScore === loserScore && (winnerScore > 0 || loserScore > 0),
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
      if (existing.gamertag.toLowerCase() !== player.gamertag.toLowerCase()) {
        // Same stats, different name = duplicate player (gamertag change), skip
        return
      }
    }
    
    // Use gamertag as key to avoid removing legitimate players
    seen.set(player.gamertag.toLowerCase(), player)
  })
  
  return Array.from(seen.values())
}
