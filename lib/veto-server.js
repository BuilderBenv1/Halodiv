// Storage and access control for map veto rooms. Every read and write goes
// through the API routes, which use the service-role key; the table has no
// public policies, so nobody can change a veto except through the rules in
// lib/veto.js.

import { randomBytes, createHash, randomInt } from 'node:crypto'
import { serviceClient } from './service-db'
import { getContentOverrides } from './content'
import { CONTENT_SLOTS } from './content-slots'
import { parsePool, DEFAULT_POOL_TEXT, BEST_OF_OPTIONS, nextStep, applyAction } from './veto'

export const NOT_SET_UP = 'The map veto is not switched on yet: the veto_rooms table or the SUPABASE_SERVICE_ROLE_KEY setting is missing.'

const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
const hash = (token) => createHash('sha256').update(String(token)).digest('hex')
const newToken = () => randomBytes(24).toString('hex')
const newCode = () => Array.from({ length: 6 }, () => CODE_ALPHABET[randomInt(CODE_ALPHABET.length)]).join('')

export function cleanName(value) {
  return String(value || '').replace(/\s+/g, ' ').trim().slice(0, 40)
}

export function cleanCode(value) {
  const code = String(value || '').toUpperCase().replace(/[^A-Z0-9]/g, '')
  return code.length === 6 ? code : null
}

export async function currentPool() {
  const overrides = await getContentOverrides()
  const text = typeof overrides['veto.pool'] === 'string' ? overrides['veto.pool'] : CONTENT_SLOTS['veto.pool']?.default
  const pool = parsePool(text)
  return pool.length >= 4 ? pool : parsePool(DEFAULT_POOL_TEXT)
}

export async function createRoom({ teamName, opponentName, seat, bestOf }) {
  const db = serviceClient()
  if (!db) return { error: NOT_SET_UP, status: 503 }
  const name = cleanName(teamName)
  const opponent = cleanName(opponentName)
  if (!name) return { error: 'Enter your team name.', status: 400 }
  if (opponent && opponent.toLowerCase() === name.toLowerCase()) return { error: 'The two teams need different names.', status: 400 }
  if (!['high', 'low'].includes(seat)) return { error: 'Choose which team is the higher seed.', status: 400 }
  if (!BEST_OF_OPTIONS.includes(bestOf)) return { error: 'Choose best of 5 or best of 7.', status: 400 }

  const other = seat === 'high' ? 'low' : 'high'
  const state = {
    bestOf,
    pool: await currentPool(),
    hostSeat: seat,
    expected: { [other]: opponent || null },
    teams: { [seat]: { name }, [other]: null },
    bans: [],
    picks: [],
  }
  const token = newToken()

  // Tidy away old rooms so the table does not grow for ever.
  await db.from('veto_rooms').delete().lt('created_at', new Date(Date.now() - 120 * 86400000).toISOString())

  for (let attempt = 0; attempt < 5; attempt++) {
    const code = newCode()
    const { error } = await db.from('veto_rooms').insert({ code, state, version: 0, host_token: hash(token) })
    if (!error) return { code, token }
    if (error.code !== '23505') return { error: /veto_rooms/.test(error.message) ? NOT_SET_UP : `Could not create the room: ${error.message}`, status: 503 }
  }
  return { error: 'Could not create a room. Try again.', status: 500 }
}

async function loadRoom(db, code) {
  const { data, error } = await db.from('veto_rooms').select('*').eq('code', code).limit(1)
  if (error) return { error: NOT_SET_UP, status: 503 }
  if (!data || !data[0]) return { error: 'No veto room with that code.', status: 404 }
  return { row: data[0] }
}

function seatFor(row, token) {
  if (!token) return null
  const h = hash(token)
  if (row.host_token === h) return row.state.hostSeat
  if (row.guest_token && row.guest_token === h) return row.state.hostSeat === 'high' ? 'low' : 'high'
  return null
}

// What anyone may see: the state, never the tokens.
function view(row, token) {
  return { code: row.code, state: row.state, version: row.version, you: seatFor(row, token), step: nextStep(row.state) }
}

export async function getRoom(code, token) {
  const db = serviceClient()
  if (!db) return { error: NOT_SET_UP, status: 503 }
  const loaded = await loadRoom(db, code)
  if (loaded.error) return loaded
  return view(loaded.row, token)
}

async function save(db, row, state, extra = {}) {
  // The version check stops two actions sent at the same moment from both
  // being applied.
  const { data, error } = await db.from('veto_rooms')
    .update({ state, version: row.version + 1, updated_at: new Date().toISOString(), ...extra })
    .eq('code', row.code).eq('version', row.version).select('*')
  if (error) return { error: `Could not save: ${error.message}`, status: 500 }
  if (!data || !data[0]) return { error: 'Someone else just made a move. Check the board and try again.', status: 409 }
  return { row: data[0] }
}

export async function joinRoom(code, teamName) {
  const db = serviceClient()
  if (!db) return { error: NOT_SET_UP, status: 503 }
  const loaded = await loadRoom(db, code)
  if (loaded.error) return loaded
  const { row } = loaded
  if (row.guest_token) return { error: 'Both captains have already joined this room. You can still watch.', status: 409 }
  const seat = row.state.hostSeat === 'high' ? 'low' : 'high'
  const name = cleanName(teamName) || row.state.expected?.[seat] || ''
  if (!name) return { error: 'Enter your team name.', status: 400 }
  if (name.toLowerCase() === row.state.teams[row.state.hostSeat].name.toLowerCase()) return { error: 'That is the other team\'s name.', status: 400 }
  const token = newToken()
  const state = { ...row.state, teams: { ...row.state.teams, [seat]: { name } } }
  const saved = await save(db, row, state, { guest_token: hash(token) })
  if (saved.error) return saved
  return { ...view(saved.row, token), token }
}

export async function actInRoom(code, token, action) {
  const db = serviceClient()
  if (!db) return { error: NOT_SET_UP, status: 503 }
  const loaded = await loadRoom(db, code)
  if (loaded.error) return loaded
  const { row } = loaded
  const seat = seatFor(row, token)
  if (!seat) return { error: 'Only the two captains can ban and pick.', status: 403 }
  const result = applyAction(row.state, seat, {
    type: action?.type,
    map: typeof action?.map === 'string' ? action.map : '',
    mode: typeof action?.mode === 'string' ? action.mode : '',
  })
  if (result.error) return { error: result.error, status: 400 }
  const saved = await save(db, row, result.state)
  if (saved.error) return saved
  return view(saved.row, token)
}
