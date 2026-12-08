import { NextResponse } from 'next/server'
import {
  adminConfigured, passwordMatches, issueAdminCookie, clearAdminCookie, isAdminRequest,
} from '../../../../lib/admin-auth'

export const dynamic = 'force-dynamic'

export async function GET() {
  return NextResponse.json({ admin: isAdminRequest() })
}

export async function POST(request) {
  if (!adminConfigured()) {
    return NextResponse.json({ admin: false, error: 'No admin password has been set for this site yet.' }, { status: 503 })
  }
  let password = ''
  try { password = (await request.json())?.password } catch {}
  if (!passwordMatches(password)) {
    // Slow down guessing.
    await new Promise(resolve => setTimeout(resolve, 600))
    return NextResponse.json({ admin: false, error: 'That password is not right.' }, { status: 401 })
  }
  issueAdminCookie()
  return NextResponse.json({ admin: true })
}

export async function DELETE() {
  clearAdminCookie()
  return NextResponse.json({ admin: false })
}
