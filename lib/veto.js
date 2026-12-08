// Map veto rules. Pure functions shared by the server (which enforces them)
// and the browser (which uses them to show what can be chosen).
//
// A series is best of 5 or 7. Two seats: 'high' (higher seed) and 'low'.
//   1. Each team bans one map, higher seed first.
//   2. Games are then picked in order. The higher seed picks the odd games
//      (1, 3, 5, 7), the lower seed picks the even games (2, 4, 6).
//   3. Games 2, 5 and 7 are Slayer. Every other game is an objective mode,
//      chosen by the team picking the map.
//   4. A map can be played at most twice in a series, and never twice on the
//      same mode.

export const SLAYER = 'Slayer'
export const SLAYER_GAMES = [2, 5, 7]
export const MAX_PLAYS_PER_MAP = 2
export const BEST_OF_OPTIONS = [5, 7]

export const DEFAULT_POOL_TEXT = [
  'Aquarius: Capture the Flag',
  'Empyrean: Capture the Flag',
  'Lattice: King of the Hill, Oddball',
  'Live Fire: Slayer, Strongholds, Oddball, King of the Hill',
  'Origin: Slayer, Capture the Flag',
  'Recharge: Slayer, Strongholds, Oddball, King of the Hill',
  'Solitude: Slayer, King of the Hill',
  'Streets: Slayer, Oddball, King of the Hill',
].join('\n')

// "Map: Mode, Mode" per line -> [{ map, modes }]
export function parsePool(text) {
  const pool = []
  for (const line of String(text || '').split('\n')) {
    const cut = line.indexOf(':')
    if (cut < 1) continue
    const map = line.slice(0, cut).trim()
    const modes = [...new Set(line.slice(cut + 1).split(',').map(m => m.trim()).filter(Boolean))]
      .map(m => (m.toLowerCase() === 'slayer' ? SLAYER : m))
    if (!map || modes.length === 0 || pool.some(p => p.map.toLowerCase() === map.toLowerCase())) continue
    pool.push({ map: map.slice(0, 40), modes: modes.map(m => m.slice(0, 40)).slice(0, 8) })
  }
  return pool.slice(0, 20)
}

export function isSlayerGame(game) {
  return SLAYER_GAMES.includes(game)
}

export function seatForGame(game) {
  return game % 2 === 1 ? 'high' : 'low'
}

// What happens next: { type: 'waiting' | 'ban' | 'pick' | 'done', seat, game }
export function nextStep(state) {
  if (!state.teams.high || !state.teams.low) return { type: 'waiting' }
  if (state.bans.length === 0) return { type: 'ban', seat: 'high' }
  if (state.bans.length === 1) return { type: 'ban', seat: 'low' }
  if (state.picks.length >= state.bestOf) return { type: 'done' }
  const game = state.picks.length + 1
  return { type: 'pick', seat: seatForGame(game), game }
}

function plays(state, map) {
  return state.picks.filter(p => p.map === map).length
}

function used(state, map, mode) {
  return state.picks.some(p => p.map === map && p.mode === mode)
}

function isBanned(state, map) {
  return state.bans.some(b => b.map === map)
}

// Could the remaining Slayer games still be filled after these picks?
function slayerStillPossible(state) {
  let needed = 0
  for (let game = state.picks.length + 1; game <= state.bestOf; game++) if (isSlayerGame(game)) needed++
  if (needed === 0) return true
  const available = state.pool.filter(p =>
    p.modes.includes(SLAYER) && !isBanned(state, p.map) && !used(state, p.map, SLAYER) && plays(state, p.map) < MAX_PLAYS_PER_MAP).length
  return available >= needed
}

export function banOptions(state) {
  return state.pool.filter(p => !isBanned(state, p.map)).map(p => p.map).filter(map => {
    // A ban must leave enough Slayer maps for the Slayer games.
    const after = { ...state, bans: [...state.bans, { map }] }
    return slayerStillPossible(after)
  })
}

// Legal choices for the game being picked: [{ map, modes: [...] }]
export function pickOptions(state) {
  const step = nextStep(state)
  if (step.type !== 'pick') return []
  const slayer = isSlayerGame(step.game)
  const options = []
  for (const entry of state.pool) {
    if (isBanned(state, entry.map) || plays(state, entry.map) >= MAX_PLAYS_PER_MAP) continue
    const modes = entry.modes.filter(mode => {
      if (slayer ? mode !== SLAYER : mode === SLAYER) return false
      if (used(state, entry.map, mode)) return false
      const after = { ...state, picks: [...state.picks, { game: step.game, map: entry.map, mode }] }
      return slayerStillPossible(after)
    })
    if (modes.length) options.push({ map: entry.map, modes })
  }
  return options
}

// Applies an action if it is legal. Returns { state } or { error }.
export function applyAction(state, seat, action) {
  const step = nextStep(state)
  if (step.type === 'waiting') return { error: 'Waiting for the other captain to join.' }
  if (step.type === 'done') return { error: 'This veto is finished.' }
  if (step.seat !== seat) return { error: 'It is the other team\'s turn.' }

  if (step.type === 'ban') {
    if (action.type !== 'ban') return { error: 'This turn is a ban.' }
    if (!banOptions(state).includes(action.map)) return { error: 'That map cannot be banned.' }
    return { state: { ...state, bans: [...state.bans, { seat, map: action.map }] } }
  }

  if (action.type !== 'pick') return { error: 'This turn is a pick.' }
  const option = pickOptions(state).find(o => o.map === action.map)
  const mode = isSlayerGame(step.game) ? SLAYER : action.mode
  if (!option || !option.modes.includes(mode)) return { error: 'That map and mode cannot be picked for this game.' }
  return { state: { ...state, picks: [...state.picks, { game: step.game, seat, map: action.map, mode }] } }
}

export function seriesText(state) {
  const lines = [`${state.teams.high?.name || 'Higher seed'} vs ${state.teams.low?.name || 'Lower seed'} (Bo${state.bestOf})`]
  if (state.bans.length) lines.push(`Bans: ${state.bans.map(b => `${b.map} (${state.teams[b.seat]?.name})`).join(', ')}`)
  for (const p of state.picks) lines.push(`Game ${p.game}: ${p.mode} on ${p.map} (${state.teams[p.seat]?.name})`)
  return lines.join('\n')
}
