import { NextResponse } from 'next/server'
import { getRoom, joinRoom, actInRoom, cleanCode } from '../../../../lib/veto-server'

export const dynamic = 'force-dynamic'

const tokenFrom = (request) => request.headers.get('x-veto-token') || ''
const reply = (result) => result.error
  ? NextResponse.json({ error: result.error }, { status: result.status || 400 })
  : NextResponse.json(result, { headers: { 'Cache-Control': 'no-store' } })

export async function GET(request, { params }) {
  const code = cleanCode(params.code)
  if (!code) return NextResponse.json({ error: 'No veto room with that code.' }, { status: 404 })
  return reply(await getRoom(code, tokenFrom(request)))
}

export async function POST(request, { params }) {
  const code = cleanCode(params.code)
  if (!code) return NextResponse.json({ error: 'No veto room with that code.' }, { status: 404 })
  let body = {}
  try { body = await request.json() } catch {}
  if (body.action === 'join') return reply(await joinRoom(code, body.teamName))
  if (body.action === 'ban' || body.action === 'pick') {
    return reply(await actInRoom(code, tokenFrom(request), { type: body.action, map: body.map, mode: body.mode }))
  }
  return NextResponse.json({ error: 'Unknown action.' }, { status: 400 })
}
