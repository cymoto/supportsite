// Everything that keeps strangers out: the keypad session cookie, and the lockout
// that stops anyone guessing the keypad code or the editing key.

export type GuardEnv = {
  DB: D1Database
  KEYPAD_CODE?: string
  WRITE_KEY?: string
}

export type TryKind = 'unlock' | 'write'

/** Wrong tries allowed before an address is locked out. */
const FREE_TRIES = 5
/** The first lockout. Each wrong try after that doubles it, up to MAX_LOCK_MS. */
const FIRST_LOCK_MS = 15 * 60 * 1000
const MAX_LOCK_MS = 24 * 60 * 60 * 1000
/** Wrong tries are forgotten after a quiet day. */
const FORGET_AFTER_MS = 24 * 60 * 60 * 1000

const SESSION_COOKIE = 'sup_session'
const SESSION_MS = 30 * 24 * 60 * 60 * 1000

// ---------- Lockout ----------

/** The result of checking a code or key: let in, wrong (with tries left), or locked out. */
export type TryResult =
  | { outcome: 'right' }
  | { outcome: 'wrong'; triesLeft: number }
  | { outcome: 'locked'; retryAfterSeconds: number; siteWide?: boolean }

/** Keypad tries allowed per hour from everyone together, so many addresses can't share the guessing. */
const UNLOCK_TRIES_PER_HOUR = 100
const HOUR_MS = 60 * 60 * 1000

/**
 * Checks a typed secret against the real one.
 *
 * Each try is counted in the database before the secret is compared, in one statement that also
 * refuses the try if the sender is locked out. The database runs writes one at a time, so a burst
 * of guesses sent together gets counted one by one: after the 5th, the rest are refused unchecked.
 * Keypad tries also count toward a site-wide hourly cap.
 */
export async function tryKey(env: GuardEnv, request: Request, kind: TryKind, typed: string, real: string): Promise<TryResult> {
  const sender = senderGroup(request)
  const now = Date.now()

  if (kind === 'unlock') {
    const siteWide = await claimSiteWideTry(env, now)
    if (siteWide) return siteWide
  }

  const counted = await countTry(env, sender, kind, now)
  if (!counted) return lockedFor(await lockedUntil(env, sender, kind) - now)

  if (sameText(typed, real)) {
    await env.DB.prepare('DELETE FROM failed_tries WHERE ip = ? AND kind = ?').bind(sender, kind).run()
    return { outcome: 'right' }
  }

  if (counted.locked_until > now) return lockedFor(counted.locked_until - now)
  return { outcome: 'wrong', triesLeft: FREE_TRIES - counted.failures }
}

/**
 * Counts one try for this sender, unless they're locked out (then returns null and counts nothing).
 * Reaching FREE_TRIES starts a lockout right away, so it's in place before the next try arrives.
 */
async function countTry(env: GuardEnv, sender: string, kind: TryKind, now: number) {
  const fresh = `CASE WHEN ?3 - last_failed_at < ${FORGET_AFTER_MS} THEN failures + 1 ELSE 1 END`
  return env.DB.prepare(
    `INSERT INTO failed_tries (ip, kind, failures, last_failed_at, locked_until) VALUES (?1, ?2, 1, ?3, 0)
     ON CONFLICT (ip, kind) DO UPDATE SET
       failures = ${fresh},
       locked_until = ${lockUntilSql(fresh)},
       last_failed_at = ?3
     WHERE failed_tries.locked_until <= ?3
     RETURNING failures, locked_until`,
  )
    .bind(sender, kind, now)
    .first<{ failures: number; locked_until: number }>()
}

/** SQL for when a lockout ends after `failures` tries: none below FREE_TRIES, then 15 minutes doubling to a day. */
function lockUntilSql(failures: string): string {
  const steps: string[] = []
  for (let count = FREE_TRIES; lockLength(count) < MAX_LOCK_MS; count++) steps.push(`WHEN ${count} THEN ?3 + ${lockLength(count)}`)
  return `CASE WHEN ${failures} < ${FREE_TRIES} THEN 0 ELSE (CASE ${failures} ${steps.join(' ')} ELSE ?3 + ${MAX_LOCK_MS} END) END`
}

async function lockedUntil(env: GuardEnv, sender: string, kind: TryKind): Promise<number> {
  const row = await env.DB.prepare('SELECT locked_until FROM failed_tries WHERE ip = ? AND kind = ?')
    .bind(sender, kind)
    .first<{ locked_until: number }>()
  return row?.locked_until ?? Date.now()
}

/** Takes one of this hour's site-wide keypad tries, or answers "locked" when they're used up. */
async function claimSiteWideTry(env: GuardEnv, now: number): Promise<TryResult | null> {
  const windowStart = now - (now % HOUR_MS)
  const claimed = await env.DB.prepare(
    `INSERT INTO global_tries (kind, window_start, tries) VALUES ('unlock', ?1, 1)
     ON CONFLICT (kind) DO UPDATE SET
       tries = CASE WHEN window_start = ?1 THEN tries + 1 ELSE 1 END,
       window_start = ?1
     WHERE NOT (global_tries.window_start = ?1 AND global_tries.tries >= ${UNLOCK_TRIES_PER_HOUR})
     RETURNING tries`,
  )
    .bind(windowStart)
    .first()
  return claimed ? null : { ...lockedFor(windowStart + HOUR_MS - now), siteWide: true }
}

/** 15 minutes at the 5th wrong try, 30 at the 6th, 60 at the 7th... up to a day. */
function lockLength(failures: number): number {
  return Math.min(FIRST_LOCK_MS * 2 ** (failures - FREE_TRIES), MAX_LOCK_MS)
}

function lockedFor(ms: number): Extract<TryResult, { outcome: 'locked' }> {
  return { outcome: 'locked', retryAfterSeconds: Math.max(1, Math.ceil(ms / 1000)) }
}

/**
 * Who is trying, as Cloudflare saw them. An IPv4 address counts alone. An IPv6 address counts as
 * its whole /64 network, because one home or server usually gets a /64 and can pick any address in it.
 */
export function senderGroup(request: Request): string {
  const address = request.headers.get('CF-Connecting-IP') ?? 'unknown'
  return address.includes(':') ? ipv6Network(address) : address
}

/** The first four groups of an IPv6 address, like 2001:db8:1:2::/64. */
function ipv6Network(address: string): string {
  const [head, tail = ''] = address.toLowerCase().split('::')
  const headGroups = head ? head.split(':') : []
  const tailGroups = address.includes('::') && tail ? tail.split(':') : []
  const missing = Math.max(0, 8 - headGroups.length - tailGroups.length)
  const groups = [...headGroups, ...Array(missing).fill('0'), ...tailGroups]
  return `${groups.slice(0, 4).map((group) => group.replace(/^0+(?=.)/, '')).join(':')}::/64`
}

/** Compares two strings in constant time, so a secret can't be guessed by timing. */
export function sameText(a: string, b: string): boolean {
  const encoder = new TextEncoder()
  const left = encoder.encode(a)
  const right = encoder.encode(b)
  if (left.length !== right.length) return false
  return crypto.subtle.timingSafeEqual(left, right)
}

// ---------- Sessions ----------

/** Starts a session after the right keypad code and returns the Set-Cookie header for it. */
export async function startSession(env: GuardEnv): Promise<string> {
  const token = randomToken()
  const now = Date.now()
  await env.DB.batch([
    env.DB.prepare('DELETE FROM sessions WHERE expires_at < ?').bind(now),
    env.DB.prepare('INSERT INTO sessions (token_hash, expires_at) VALUES (?, ?)').bind(await sha256(token), now + SESSION_MS),
  ])
  return `${SESSION_COOKIE}=${token}; Path=/api; HttpOnly; Secure; SameSite=Strict; Max-Age=${SESSION_MS / 1000}`
}

/** True if the request carries a live session cookie. */
export async function hasSession(env: GuardEnv, request: Request): Promise<boolean> {
  const token = readCookie(request, SESSION_COOKIE)
  if (!token) return false
  const found = await env.DB.prepare('SELECT 1 FROM sessions WHERE token_hash = ? AND expires_at > ?')
    .bind(await sha256(token), Date.now())
    .first()
  return found !== null
}

function readCookie(request: Request, name: string): string | null {
  const cookies = request.headers.get('Cookie') ?? ''
  for (const part of cookies.split(';')) {
    const [key, ...value] = part.trim().split('=')
    if (key === name) return value.join('=')
  }
  return null
}

function randomToken(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(32))
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('')
}

async function sha256(text: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('')
}
