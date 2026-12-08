// Server-only Supabase client using the service-role key. Never import this
// from a client component.
import { createClient } from '@supabase/supabase-js'

export function serviceClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!url || !key) return null
  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { fetch: (input, options = {}) => fetch(input, { ...options, cache: 'no-store' }) },
  })
}
