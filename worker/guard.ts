// Everything that keeps strangers out: the session cookie that "Sign in with Google" gives.

export type GuardEnv = {
  DB: D1Database
}

const SESSION_COOKIE = 'sup_session'
const SESSION_MS = 30 * 24 * 60 * 60 * 1000

// ---------- Sessions ----------

/** Starts a session after a Google sign-in and returns the Set-Cookie header for it. */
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
