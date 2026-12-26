// One-off. Recovers scrim ids for games imported while Leaf's totals were
// blocked, reads the series damage, and writes SQL to fill it in.
import crypto from 'node:crypto'
import { readFileSync, writeFileSync, existsSync } from 'node:fs'

const LEAF = 'https://leafapp.co'
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36'

const [, , mapPath = 'map.txt', startArg = '11400', endArg = '11740', apiArg = ''] = process.argv
if (!apiArg) {
  console.error('Usage: node scripts/leaf-backfill-damage.mjs map.txt 11400 11740 https://your-deployment.vercel.app')
  process.exit(1)
}
const API = apiArg.replace(/\/+$/, '') + '/api/leaf'
const START = Number(startArg)
const END = Number(endArg)
const sleep = ms => new Promise(r => setTimeout(r, ms))

let cookie = null
let cookieAt = 0

async function solve(html, url, setCookies) {
  const script = html.match(/<script[^>]*id="anubis_challenge"[^>]*>([\s\S]*?)<\/script>/)
  if (!script) return null
  let parsed
  try { parsed = JSON.parse(script[1]) } catch { return null }
  const data = parsed.challenge && typeof parsed.challenge === 'object' ? parsed.challenge : {}
  const randomData = data.randomData || (typeof parsed.challenge === 'string' ? parsed.challenge : null)
  const id = data.id || parsed.id || null
  if (!randomData) return null

  const difficulty = Number(parsed.rules?.difficulty ?? data.difficulty ?? 4)
  const zeroBytes = Math.floor(difficulty / 2)
  const odd = difficulty % 2 === 1
  const started = Date.now()
  const prefix = Buffer.from(randomData, 'utf8')
  const buf = Buffer.alloc(prefix.length + 20)

  let nonce = 0
  let digest = null
  for (;;) {
    const n = String(nonce)
    prefix.copy(buf, 0)
    buf.write(n, prefix.length, 'utf8')
    const d = crypto.createHash('sha256').update(buf.subarray(0, prefix.length + n.length)).digest()
    let ok = true
    for (let i = 0; i < zeroBytes; i++) if (d[i] !== 0) { ok = false; break }
    if (ok && odd && (d[zeroBytes] >> 4) !== 0) ok = false
    if (ok) { digest = d; break }
    nonce++
    if ((nonce & 0x7ff) === 0 && Date.now() - started > 45000) return null
  }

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
      ...(setCookies.length ? { Cookie: setCookies.map(c => c.split(';')[0]).join('; ') } : {}),
    },
  })
  const out = (res.headers.getSetCookie?.() ?? []).map(c => c.split(';')[0]).join('; ')
  if (!out) return null
  cookie = out
  cookieAt = Date.now()
  return out
}

const isChallenge = t => {
  if (!t) return false
  const h = t.slice(0, 6000).toLowerCase()
  return h.includes('<html') && (h.includes('anubis') || h.includes('/.within.website/'))
}

async function get(url) {
  const headers = { 'User-Agent': UA, Accept: 'text/html', Referer: LEAF + '/' }
  for (let i = 0; i < 3; i++) {
    const res = await fetch(url, { headers: cookie && Date.now() - cookieAt < 240000 ? { ...headers, Cookie: cookie } : headers })
    const setCookies = res.headers.getSetCookie?.() ?? []
    const text = await res.text()
    if (isChallenge(text)) {
      const c = await solve(text, url, setCookies)
      if (!c) return { ok: false }
      const retry = await fetch(url, { headers: { ...headers, Cookie: c } })
      const body = await retry.text()
      if (!isChallenge(body) && retry.ok) return { ok: true, text: body }
      continue
    }
    if (!res.ok) return { ok: false }
    return { ok: true, text }
  }
  return { ok: false }
}

const rows = readFileSync(mapPath, 'utf8').trim().split(/\r?\n/).filter(Boolean).map(l => l.split(','))
const dbByHalo = new Map()
for (const [halo, db] of rows) {
  const h = halo.trim()
  if (!dbByHalo.has(h)) dbByHalo.set(h, [])
  dbByHalo.get(h).push(db.trim())
}

let found
if (existsSync('scrims2.json')) {
  found = new Map(Object.entries(JSON.parse(readFileSync('scrims2.json', 'utf8'))).map(([k, v]) => [Number(k), v]))
  console.log(`Reusing scrims2.json: ${found.size} scrims`)
} else {
  const wanted = new Set(dbByHalo.keys())
  console.log(`Looking for ${wanted.size} game ids across scrims ${START}-${END}`)
  found = new Map()
  for (let id = START; id <= END; id++) {
    const res = await get(`${LEAF}/scrims/${id}/matches`)
    if (res.ok) {
      const hits = [...wanted].filter(g => res.text.includes(g))
      if (hits.length) {
        const all = [...new Set([...res.text.matchAll(/leafapp\.co\/game\/([a-f0-9-]{36})/g)].map(m => m[1]))]
        found.set(id, { all, want: hits })
        console.log(`  scrim ${id} -> ${hits.length}/${all.length} match(es)`)
        hits.forEach(h => wanted.delete(h))
      }
    }
    if (id % 25 === 0) console.log(`  ...${id}`)
    await sleep(250)
  }
  writeFileSync('scrims2.json', JSON.stringify(Object.fromEntries(found)))
  console.log(`\nMatched ${found.size} scrims. Unmatched: ${wanted.size}`)
  if (wanted.size) console.log([...wanted].join('\n'))
}

const sql = []
for (const [scrimId, entry] of found) {
  const res = await fetch(API, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ scrimId: String(scrimId), gameIds: entry.all }),
  })
  const body = await res.text()
  let data = null
  try { data = JSON.parse(body) } catch {}

  if (!res.ok || !data || !data.games) {
    console.log(`  scrim ${scrimId}: HTTP ${res.status} ${body.slice(0, 140).replace(/\s+/g, ' ')}`)
    await sleep(1200)
    continue
  }
  if (data.debug && data.debug.ok === false) {
    console.log(`  scrim ${scrimId}: totals ${data.debug.challenged ? 'challenged' : 'failed'}`)
  }

  let wrote = 0
  for (const g of data.games) {
    if (!entry.want.includes(g.gameId)) continue
    for (const t of g.teams || []) {
      for (const p of t.players || []) {
        if (!p.damage && !p.damageTaken) continue
        for (const db of dbByHalo.get(g.gameId) || []) {
          sql.push(`update player_stats set damage = ${p.damage}, damage_taken = ${p.damageTaken} where game_id = '${db}' and player_gamertag = '${p.gamertag.replace(/'/g, "''")}';`)
          wrote++
        }
      }
    }
  }
  console.log(`  scrim ${scrimId}: ${wrote} statements`)
  await sleep(1200)
}

writeFileSync('backfill.sql', sql.join('\n') + '\n')
console.log(`\nWrote ${sql.length} statements to backfill.sql`)