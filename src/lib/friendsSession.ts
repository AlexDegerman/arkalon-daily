import 'server-only'
import { cookies } from 'next/headers'

const CORE_ID_COOKIE = 'arkalon_core_id'
const SESSION_COOKIE = 'arkalon_session'
const VERIFY_TIMEOUT_MS = 5000
const CACHE_TTL_MS = 60_000
const CACHE_MAX = 5000
const MAX_TOKEN_LENGTH = 512
const ONE_YEAR = 31_536_000
const THIRTY_DAYS = 60 * 60 * 24 * 30
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/

// Verified cookie pairs, so chat polling does not ask the hub on every call
const verified = new Map<string, number>()

type CookieStore = Awaited<ReturnType<typeof cookies>>

function networkUrl(): string {
  return process.env.INTERNAL_NETWORK_URL ?? 'http://arkalon-network:3000'
}

function cookieDomain(): string | undefined {
  if (process.env.NODE_ENV === 'development') return undefined
  return process.env.COOKIE_DOMAIN ?? '.rpsleague.fi'
}

// The hub rolled the session forward, so the cookies follow it
function refreshCookies(
  cookieStore: CookieStore,
  coreId: string,
  sessionToken: string
) {
  const domain = cookieDomain()
  const options = {
    httpOnly: true,
    secure: process.env.NODE_ENV !== 'development',
    sameSite: 'lax' as const,
    ...(domain ? { domain } : {}),
    path: '/'
  }
  try {
    cookieStore.set(CORE_ID_COOKIE, coreId, { ...options, maxAge: ONE_YEAR })
    cookieStore.set(SESSION_COOKIE, sessionToken, {
      ...options,
      maxAge: THIRTY_DAYS
    })
  } catch {}
}

// Returns the signed-in player, null when signed out, throws when the hub is unreachable
export async function resolveCoreId(): Promise<string | null> {
  // Local development runs without Arkalon Network
  if (
    process.env.NODE_ENV === 'development' &&
    !process.env.INTERNAL_NETWORK_URL
  ) {
    return null
  }

  const cookieStore = await cookies()
  const coreId = cookieStore.get(CORE_ID_COOKIE)?.value?.toLowerCase()
  const sessionToken = cookieStore.get(SESSION_COOKIE)?.value
  if (
    !coreId ||
    !sessionToken ||
    !UUID_RE.test(coreId) ||
    sessionToken.length > MAX_TOKEN_LENGTH
  ) {
    return null
  }

  const key = `${coreId}:${sessionToken}`
  const cachedUntil = verified.get(key)
  if (cachedUntil && cachedUntil > Date.now()) return coreId

  const res = await fetch(`${networkUrl()}/api/identity/verify`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-internal-secret': process.env.INTERNAL_SERVICE_SECRET || ''
    },
    body: JSON.stringify({ coreId, sessionToken }),
    cache: 'no-store',
    signal: AbortSignal.timeout(VERIFY_TIMEOUT_MS)
  })
  if (!res.ok) throw new Error(`Session verify responded ${res.status}`)

  const data = (await res.json()) as { valid?: boolean }
  if (!data.valid) return null

  refreshCookies(cookieStore, coreId, sessionToken)

  if (verified.size >= CACHE_MAX) {
    const oldest = verified.keys().next().value
    if (oldest !== undefined) verified.delete(oldest)
  }
  verified.set(key, Date.now() + CACHE_TTL_MS)
  return coreId
}
