import { NextResponse } from 'next/server'
import { revalidateTag } from 'next/cache'
import { createClient } from '@supabase/supabase-js'
import { isAdminRequest } from '../../../../lib/admin-auth'
import { CONTENT_SLOTS, cleanContentValue } from '../../../../lib/content-slots'
import { DATA_TAG } from '../../../../lib/queries'

export const dynamic = 'force-dynamic'

// Writes use the service-role key, which stays on the server. The table is
// read-only to everyone else, so page text can only be changed through here
// by a signed-in admin.
function serviceClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!url || !key) return null
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } })
}

const NOT_SET_UP = 'Text editing is not switched on yet: the site_content table or the SUPABASE_SERVICE_ROLE_KEY setting is missing.'

export async function GET() {
  if (!isAdminRequest()) return NextResponse.json({ error: 'Please sign in again.' }, { status: 401 })
  const db = serviceClient()
  if (!db) return NextResponse.json({ ready: false, error: NOT_SET_UP, values: {} })
  const { data, error } = await db.from('site_content').select('key,value')
  if (error) return NextResponse.json({ ready: false, error: NOT_SET_UP, values: {} })
  const values = {}
  for (const row of data || []) if (CONTENT_SLOTS[row.key]) values[row.key] = row.value
  return NextResponse.json({ ready: true, values })
}

// Body: { values: { 'slot.key': value | null } }. null puts a slot back to
// its default.
export async function PUT(request) {
  if (!isAdminRequest()) return NextResponse.json({ error: 'Please sign in again.' }, { status: 401 })
  const db = serviceClient()
  if (!db) return NextResponse.json({ error: NOT_SET_UP }, { status: 503 })

  let body
  try { body = await request.json() } catch { body = null }
  const incoming = body?.values
  if (!incoming || typeof incoming !== 'object') return NextResponse.json({ error: 'Nothing to save.' }, { status: 400 })

  const upserts = []
  const resets = []
  for (const [key, raw] of Object.entries(incoming)) {
    const slot = CONTENT_SLOTS[key]
    if (!slot) return NextResponse.json({ error: `Unknown text slot: ${key}` }, { status: 400 })
    if (raw === null) { resets.push(key); continue }
    const value = cleanContentValue(slot, raw)
    if (value === null) return NextResponse.json({ error: `"${slot.label}" is too long or not filled in properly.` }, { status: 400 })
    upserts.push({ key, value, updated_at: new Date().toISOString() })
  }

  if (upserts.length) {
    const { error } = await db.from('site_content').upsert(upserts, { onConflict: 'key' })
    if (error) return NextResponse.json({ error: `Could not save: ${error.message}` }, { status: 500 })
  }
  if (resets.length) {
    const { error } = await db.from('site_content').delete().in('key', resets)
    if (error) return NextResponse.json({ error: `Could not reset: ${error.message}` }, { status: 500 })
  }

  revalidateTag(DATA_TAG)
  return NextResponse.json({ saved: upserts.length, reset: resets.length })
}
