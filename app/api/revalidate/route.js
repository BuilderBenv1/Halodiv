import { NextResponse } from 'next/server'
import { revalidateTag } from 'next/cache'
import { DATA_TAG } from '../../../lib/queries'

// Called by the submit and admin tools after a write so the server-rendered
// pages pick the change up straight away instead of after the cache window.
// It only clears a cache, so it needs no secret.
export async function POST() {
  revalidateTag(DATA_TAG)
  return NextResponse.json({ revalidated: true })
}
