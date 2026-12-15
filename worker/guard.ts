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

type FailedRow = { failures: number; last_failed_at: number; locked_until: number }

/** The result of checking a code or key: let in, wrong (with tries left), or locked out. */
export type TryResult =
  | { outcome: 'right' }
  | { outcome: 'wrong'; triesLeft: number }
  | { outcome: 'locked'; retryAfterSeconds: number }

/**
 * Checks a typed secret against the real one, counting wrong tries for this address.
 * A locked-out address isn't checked at all, so it can't keep guessing.
 */
export async function tryKey(env: GuardEnv, request: Request, kind: TryKind, typed: string, real: string): Promise<TryResult> {
  const ip = callerAddress(request)
  const now = Date.now()
  const row = await env.DB.prepare('SELECT failures, last_failed_at, locked_until FROM failed_tries WHERE ip = ? AND kind = ?')
    .bind(ip, kind)
    .first<FailedRow>()

  if (row && row.locked_until > now) return lockedFor(row.locked_until - now)

  if (sameText(typed, real)) {
    if (row) await env.DB.prepare('DELETE FROM failed_tries WHERE ip = ? AND kind = ?').bind(ip, kind).run()
    return { outcome: 'right' }
  }

  const earlierFailures = row && now - row.last_failed_at < FORGET_AFTER_MS ? row.failures : 0
  const failures = earlierFailures + 1
  const lockedUntil = failures >= FREE_TRIES ? now + lockLength(failures) : 0
  await env.DB.prepare(
    `INSERT INTO failed_tries (ip, kind, failures, last_failed_at, locked_until) VALUES (?, ?, ?, ?, ?)
     ON CONFLICT (ip, kind) DO UPDATE SET failures = excluded.failures,
       last_failed_at = excluded.last_failed_at, locked_until = excluded.locked_until`,
  )
    .bind(ip, kind, failures, now, lockedUntil)
    .run()

  if (lockedUntil) return lockedFor(lockedUntil - now)
  return { outcome: 'wrong', triesLeft: FREE_TRIES - failures }
}

/** 15 minutes at the 5th wrong try, 30 at the 6th, 60 at the 7th... up to a day. */
function lockLength(failures: number): number {
  return Math.min(FIRST_LOCK_MS * 2 ** (failures - FREE_TRIES), MAX_LOCK_MS)
}

function lockedFor(ms: number): TryResult {
  return { outcome: 'locked', retryAfterSeconds: Math.ceil(ms / 1000) }
}

/** The visitor's address, as Cloudflare saw it. */
function callerAddress(request: Request): string {
  return request.headers.get('CF-Connecting-IP') ?? 'unknown'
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
