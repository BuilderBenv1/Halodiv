import { NextResponse } from 'next/server'
import { createRoom } from '../../../lib/veto-server'

export const dynamic = 'force-dynamic'

export async function POST(request) {
  let body = {}
  try { body = await request.json() } catch {}
  const result = await createRoom({
    teamName: body.teamName,
    opponentName: body.opponentName,
    seat: body.seat,
    bestOf: Number(body.bestOf),
  })
  if (result.error) return NextResponse.json({ error: result.error }, { status: result.status || 400 })
  return NextResponse.json(result)
}
