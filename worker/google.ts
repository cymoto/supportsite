// Google Calendar: the "Connect Google Calendar" sign-in, and today's events.
//
// The sign-in asks only for calendar.events: read and add events, nothing else in the account.
// Google's refresh token is stored in D1 encrypted
// with a key derived from the WRITE_KEY secret, and never leaves the Worker.
// Needs Worker secrets GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET.

import type { GuardEnv } from './guard'

export type GoogleEnv = GuardEnv & {
  GOOGLE_CLIENT_ID?: string
  GOOGLE_CLIENT_SECRET?: string
}

const REDIRECT_URI = 'https://sup.cycat.dev/api/google/callback'
const SCOPE = 'https://www.googleapis.com/auth/calendar.events'
const TIME_ZONE = 'America/Los_Angeles'
const STATE_COOKIE = 'sup_oauth_state'
const STATE_MS = 10 * 60 * 1000

/** One event as the page shows it. */
export type CalendarEvent = {
  title: string
  allDay: boolean
  start: string // ISO time, or a date like 2026-12-15 for all-day events
  end: string
  location?: string
}

export function isConfigured(env: GoogleEnv): boolean {
  return Boolean(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET && env.WRITE_KEY)
}

export async function isConnected(env: GoogleEnv): Promise<boolean> {
  return (await env.DB.prepare('SELECT 1 FROM google_tokens WHERE id = 1').first()) !== null
}

/** True when the stored connection was made with permission to add events (older ones were read-only). */
export async function canAddEvents(env: GoogleEnv): Promise<boolean> {
  const row = await env.DB.prepare('SELECT scope FROM google_tokens WHERE id = 1').first<{ scope: string | null }>()
  return Boolean(row?.scope?.split(' ').includes(SCOPE))
}

// ---------- Sign-in ----------

/** Makes Google's sign-in address and a cookie that ties the returning sign-in to this browser. */
export async function startSignIn(env: GoogleEnv): Promise<{ url: string; cookie: string }> {
  const state = randomHex(32)
  const now = Date.now()
  await env.DB.batch([
    env.DB.prepare('DELETE FROM oauth_states WHERE expires_at < ?').bind(now),
    env.DB.prepare('INSERT INTO oauth_states (state_hash, expires_at) VALUES (?, ?)').bind(await sha256(state), now + STATE_MS),
  ])
  const params = new URLSearchParams({
    client_id: env.GOOGLE_CLIENT_ID ?? '',
    redirect_uri: REDIRECT_URI,
    response_type: 'code',
    scope: SCOPE,
    access_type: 'offline', // ask for a refresh token, so it stays connected
    prompt: 'consent', // Google only sends a refresh token when consent is shown
    include_granted_scopes: 'false',
    state,
  })
  // SameSite=Lax so the cookie comes back when Google sends the browser to the callback.
  const cookie = `${STATE_COOKIE}=${state}; Path=/api/google; HttpOnly; Secure; SameSite=Lax; Max-Age=${STATE_MS / 1000}`
  return { url: `https://accounts.google.com/o/oauth2/v2/auth?${params}`, cookie }
}

/**
 * Google sends the browser back here. Checks the state, swaps the code for tokens,
 * and stores the refresh token. Always answers with a redirect to the page.
 */
export async function finishSignIn(request: Request, env: GoogleEnv): Promise<Response> {
  const url = new URL(request.url)
  const state = url.searchParams.get('state') ?? ''
  const code = url.searchParams.get('code') ?? ''
  const clearCookie = `${STATE_COOKIE}=; Path=/api/google; HttpOnly; Secure; SameSite=Lax; Max-Age=0`

  const stateOk = state !== '' && readCookie(request, STATE_COOKIE) === state && (await useState(env, state))
  if (!stateOk || !code || !isConfigured(env)) return backToPage('error', clearCookie)

  const tokens = await askGoogleForTokens(env, { grant_type: 'authorization_code', code, redirect_uri: REDIRECT_URI })
  if (!tokens?.refresh_token) return backToPage('error', clearCookie)

  await saveRefreshToken(env, tokens.refresh_token, tokens.scope ?? '')
  return backToPage('connected', clearCookie)
}

/** Forgets the connection here and asks Google to revoke it. */
export async function disconnect(env: GoogleEnv): Promise<void> {
  const refreshToken = await loadRefreshToken(env)
  await env.DB.prepare('DELETE FROM google_tokens WHERE id = 1').run()
  if (refreshToken) {
    await fetch('https://oauth2.googleapis.com/revoke', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ token: refreshToken }),
    }).catch(() => undefined)
  }
}

/** True once, for a state this site made in the last 10 minutes. Each state works only once. */
async function useState(env: GoogleEnv, state: string): Promise<boolean> {
  const { meta } = await env.DB.prepare('DELETE FROM oauth_states WHERE state_hash = ? AND expires_at > ?')
    .bind(await sha256(state), Date.now())
    .run()
  return meta.changes === 1
}

function backToPage(result: 'connected' | 'error', cookie: string): Response {
  return new Response(null, { status: 302, headers: { Location: `/?calendar=${result}`, 'Set-Cookie': cookie } })
}

// ---------- Today's events ----------

/** Today's events (Los Angeles day) from the primary calendar: all-day first, then by start time. */
export function todaysEvents(env: GoogleEnv): Promise<CalendarEvent[] | 'disconnected'> {
  return eventsOnDay(env, 0)
}

/** Tomorrow's events (Los Angeles day), sorted the same way. */
export function tomorrowsEvents(env: GoogleEnv): Promise<CalendarEvent[] | 'disconnected'> {
  return eventsOnDay(env, 1)
}

/** Events on the Los Angeles day that is daysAhead days from today. */
async function eventsOnDay(env: GoogleEnv, daysAhead: number): Promise<CalendarEvent[] | 'disconnected'> {
  const accessToken = await freshAccessToken(env)
  if (!accessToken) return 'disconnected'

  const { start, end } = dayBoundsInLosAngeles(daysAhead)
  const params = new URLSearchParams({
    timeMin: start,
    timeMax: end,
    singleEvents: 'true',
    orderBy: 'startTime',
    timeZone: TIME_ZONE,
    maxResults: '50',
  })
  const response = await fetch(`https://www.googleapis.com/calendar/v3/calendars/primary/events?${params}`, {
    headers: { Authorization: `Bearer ${accessToken}` },
  })
  if (!response.ok) throw new Error(`Google Calendar answered ${response.status}`)
  const data = await response.json<{ items?: GoogleEvent[] }>()
  return (data.items ?? []).filter((item) => item.status !== 'cancelled').map(toCalendarEvent).sort(allDayFirstThenByStart)
}

/** A short-lived access token from the stored refresh token, or null when there's no working connection. */
async function freshAccessToken(env: GoogleEnv): Promise<string | null> {
  const refreshToken = await loadRefreshToken(env)
  if (!refreshToken) return null
  const tokens = await askGoogleForTokens(env, { grant_type: 'refresh_token', refresh_token: refreshToken })
  if (!tokens?.access_token) {
    // Google no longer accepts the token (revoked or expired): forget it so the Connect button shows.
    await env.DB.prepare('DELETE FROM google_tokens WHERE id = 1').run()
    return null
  }
  return tokens.access_token
}

// ---------- Adding an event ----------

/** A checked event to add: a date like 2026-12-15 and 24-hour times like 09:30, in Los Angeles time. */
export type NewEvent = {
  title: string
  date: string
  start: string
  end: string
  location: string
  description: string
}

export type AddResult = 'added' | 'disconnected' | 'needs-reconnect'

/** Adds a one-time event to the primary calendar. */
export async function addEvent(env: GoogleEnv, event: NewEvent): Promise<AddResult> {
  if (!(await canAddEvents(env))) return (await isConnected(env)) ? 'needs-reconnect' : 'disconnected'
  const accessToken = await freshAccessToken(env)
  if (!accessToken) return 'disconnected'

  const response = await fetch('https://www.googleapis.com/calendar/v3/calendars/primary/events', {
    method: 'POST',
    headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      summary: event.title,
      ...(event.location ? { location: event.location } : {}),
      ...(event.description ? { description: event.description } : {}),
      start: { dateTime: `${event.date}T${event.start}:00`, timeZone: TIME_ZONE },
      end: { dateTime: `${event.date}T${event.end}:00`, timeZone: TIME_ZONE },
    }),
  })
  if (response.status === 403) return 'needs-reconnect'
  if (!response.ok) throw new Error(`Google Calendar answered ${response.status}`)
  return 'added'
}

type GoogleEvent = {
  status?: string
  summary?: string
  location?: string
  start?: { date?: string; dateTime?: string }
  end?: { date?: string; dateTime?: string }
}

function toCalendarEvent(item: GoogleEvent): CalendarEvent {
  const allDay = Boolean(item.start?.date)
  return {
    title: item.summary || '(No title)',
    allDay,
    start: item.start?.dateTime ?? item.start?.date ?? '',
    end: item.end?.dateTime ?? item.end?.date ?? '',
    ...(item.location ? { location: item.location } : {}),
  }
}

function allDayFirstThenByStart(a: CalendarEvent, b: CalendarEvent): number {
  if (a.allDay !== b.allDay) return a.allDay ? -1 : 1
  return new Date(a.start).getTime() - new Date(b.start).getTime()
}

/** Midnight to midnight on a Los Angeles day (today plus daysAhead), as RFC 3339 times with LA's offset. */
function dayBoundsInLosAngeles(daysAhead: number): { start: string; end: string } {
  const today = new Intl.DateTimeFormat('en-CA', { timeZone: TIME_ZONE }).format(new Date())
  const day = addDays(today, daysAhead)
  const nextDay = addDays(today, daysAhead + 1)
  return { start: `${day}T00:00:00${offsetOn(day)}`, end: `${nextDay}T00:00:00${offsetOn(nextDay)}` }
}

/** A YYYY-MM-DD date moved by some whole days. */
function addDays(date: string, days: number): string {
  const moved = new Date(`${date}T12:00:00Z`)
  moved.setUTCDate(moved.getUTCDate() + days)
  return moved.toISOString().slice(0, 10)
}

/** Los Angeles' UTC offset on a date, like -08:00 (or -07:00 in summer). */
function offsetOn(date: string): string {
  const name = new Intl.DateTimeFormat('en-US', { timeZone: TIME_ZONE, timeZoneName: 'longOffset' })
    .formatToParts(new Date(`${date}T12:00:00Z`))
    .find((part) => part.type === 'timeZoneName')?.value
  return name?.replace('GMT', '') || '-08:00'
}

// ---------- Talking to Google's token endpoint ----------

type TokenAnswer = { access_token?: string; refresh_token?: string; scope?: string }

async function askGoogleForTokens(env: GoogleEnv, fields: Record<string, string>): Promise<TokenAnswer | null> {
  const response = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ client_id: env.GOOGLE_CLIENT_ID ?? '', client_secret: env.GOOGLE_CLIENT_SECRET ?? '', ...fields }),
  })
  if (!response.ok) return null
  return response.json<TokenAnswer>()
}

// ---------- The stored refresh token, encrypted ----------

async function saveRefreshToken(env: GoogleEnv, refreshToken: string, scope: string): Promise<void> {
  const iv = crypto.getRandomValues(new Uint8Array(12))
  const encrypted = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await tokenKey(env), new TextEncoder().encode(refreshToken))
  await env.DB.prepare(
    `INSERT INTO google_tokens (id, encrypted, iv, scope, connected_at) VALUES (1, ?, ?, ?, datetime('now'))
     ON CONFLICT (id) DO UPDATE SET encrypted = excluded.encrypted, iv = excluded.iv, scope = excluded.scope,
       connected_at = excluded.connected_at`,
  )
    .bind(toBase64(new Uint8Array(encrypted)), toBase64(iv), scope)
    .run()
}

/** The refresh token, or null if not connected or it can't be decrypted (say, WRITE_KEY changed). */
async function loadRefreshToken(env: GoogleEnv): Promise<string | null> {
  const row = await env.DB.prepare('SELECT encrypted, iv FROM google_tokens WHERE id = 1').first<{ encrypted: string; iv: string }>()
  if (!row || !env.WRITE_KEY) return null
  try {
    const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: fromBase64(row.iv) }, await tokenKey(env), fromBase64(row.encrypted))
    return new TextDecoder().decode(plain)
  } catch {
    return null
  }
}

/** An AES-GCM key derived (HKDF) from the WRITE_KEY secret, so no extra secret is needed. */
async function tokenKey(env: GoogleEnv): Promise<CryptoKey> {
  const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(env.WRITE_KEY ?? ''), 'HKDF', false, ['deriveKey'])
  return crypto.subtle.deriveKey(
    { name: 'HKDF', hash: 'SHA-256', salt: new TextEncoder().encode('sup.cycat.dev'), info: new TextEncoder().encode('google-refresh-token') },
    base,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  )
}

// ---------- Small helpers ----------

function readCookie(request: Request, name: string): string | null {
  for (const part of (request.headers.get('Cookie') ?? '').split(';')) {
    const [key, ...value] = part.trim().split('=')
    if (key === name) return value.join('=')
  }
  return null
}

function randomHex(bytes: number): string {
  return Array.from(crypto.getRandomValues(new Uint8Array(bytes)), (byte) => byte.toString(16).padStart(2, '0')).join('')
}

async function sha256(text: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('')
}

function toBase64(bytes: Uint8Array): string {
  return btoa(String.fromCharCode(...bytes))
}

function fromBase64(text: string): Uint8Array {
  return Uint8Array.from(atob(text), (char) => char.charCodeAt(0))
}
