// Server-only admin sign-in. The password lives in the ADMIN_PASSWORD
// environment variable and is checked here on the server, so it is never
// shipped to the browser. A successful sign-in sets a signed, http-only
// cookie that the admin API routes verify.

import { createHmac, createHash, timingSafeEqual } from 'node:crypto'
import { cookies } from 'next/headers'

export const ADMIN_COOKIE = 'hdc_admin'
const MAX_AGE_SECONDS = 60 * 60 * 12

// ADMIN_PASSWORD is the one to set. The old public variable is read only so
// sign-in keeps working until ADMIN_PASSWORD has been added.
function adminPassword() {
  return process.env.ADMIN_PASSWORD || process.env.NEXT_PUBLIC_ADMIN_PASSWORD || ''
}

function secret() {
  return createHash('sha256').update(`hdc-admin:${adminPassword()}`).digest()
}

function sign(expires) {
  return createHmac('sha256', secret()).update(String(expires)).digest('hex')
}

function safeEqual(a, b) {
  const x = Buffer.from(String(a))
  const y = Buffer.from(String(b))
  return x.length === y.length && timingSafeEqual(x, y)
}

export function adminConfigured() {
  return adminPassword().length > 0
}

export function passwordMatches(candidate) {
  const real = adminPassword()
  if (!real || typeof candidate !== 'string') return false
  // Compare digests so the check takes the same time whatever the length.
  const digest = (v) => createHash('sha256').update(v).digest()
  return timingSafeEqual(digest(candidate), digest(real))
}

export function issueAdminCookie() {
  const expires = Date.now() + MAX_AGE_SECONDS * 1000
  cookies().set(ADMIN_COOKIE, `${expires}.${sign(expires)}`, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: MAX_AGE_SECONDS,
  })
}

export function clearAdminCookie() {
  cookies().delete(ADMIN_COOKIE)
}

// Changing the password invalidates every existing session, because the
// signing secret is derived from it.
export function isAdminRequest() {
  if (!adminConfigured()) return false
  const raw = cookies().get(ADMIN_COOKIE)?.value || ''
  const [expires, signature] = raw.split('.')
  if (!expires || !signature) return false
  if (!(Number(expires) > Date.now())) return false
  return safeEqual(signature, sign(expires))
}
