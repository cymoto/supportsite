// The Worker behind sup.cycat.dev.
// Requests to /api/* come here; everything else is the built page in ./dist.
//
//   GET    /api/session      is this browser unlocked?    (open)
//   POST   /api/unlock       { code } -> session cookie    (open, locked out after wrong tries)
//   GET    /api/lists        every list, newest first     (needs session)
//   GET    /api/key-check    is the editing key right?    (needs key)
//   POST   /api/items        add { list, title }          (needs key)
//   DELETE /api/items/:id    remove one item              (needs key)
//   GET    /api/todos?list=  the to-do or shopping list, oldest first (needs session)
//   POST   /api/todos        add { title, list }          (needs key; list is todo or shopping)
//   DELETE /api/todos/:id    check one off (deletes it)   (needs key)
//   GET    /api/recurring    daily + weekly to-dos        (needs session)
//   POST   /api/recurring    add { title, period }        (needs key)
//   PUT    /api/recurring/:id  { checked } for this day/week (needs key)
//   DELETE /api/recurring/:id  remove from the list       (needs key)
//   GET    /api/notes        the notes text               (needs session)
//   PUT    /api/notes        save { body }                (needs key)
//   GET    /api/headline     the note at the top          (needs session)
//   PUT    /api/headline     save { body }                (needs key)
//   GET    /api/google/status    { configured, connected } (needs session)
//   GET    /api/google/today     today's calendar events   (needs session)
//   GET    /api/google/tomorrow  tomorrow's calendar events (needs session)
//   POST   /api/google/start     -> { url } for Google sign-in (needs key)
//   GET    /api/google/callback  Google sends the browser back here (checked by one-time state)
//   POST   /api/google/disconnect  forget and revoke       (needs key)
//   POST   /api/google/events  add { title, date, start, end, location, description } (needs key)
//
// Every route but /api/session and /api/unlock needs the session cookie that the right keypad code
// (Worker secret KEYPAD_CODE) gives. Writing also needs the editing key (Worker secret WRITE_KEY),
// sent as "Authorization: Bearer <key>". Wrong codes and keys lock the sender's address out for a while.

import { addEvent, canAddEvents, disconnect, finishSignIn, isConfigured, isConnected, startSignIn, todaysEvents, tomorrowsEvents, type GoogleEnv, type NewEvent } from './google'
import { hasSession, startSession, tryKey, type TryResult } from './guard'

type Env = GoogleEnv

const LISTS = ['anime', 'movies', 'manga', 'books'] as const
type ListName = (typeof LISTS)[number]

type Item = { id: number; list: ListName; title: string }

const MAX_TITLE_LENGTH = 200

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url)
    let response: Response
    try {
      response = await route(request, url.pathname, env)
    } catch (error) {
      console.error(error)
      response = json({ error: 'Something went wrong' }, 500)
    }
    return withSecurityHeaders(response)
  },
} satisfies ExportedHandler<Env>

async function route(request: Request, path: string, env: Env): Promise<Response> {
  if (request.method === 'GET' && path === '/api/session') return json({ unlocked: await hasSession(env, request) })
  if (request.method === 'POST' && path === '/api/unlock') return unlock(request, env)
  // Google's redirect is a cross-site visit, so the SameSite=Strict session cookie isn't sent;
  // the one-time state (made only by a signed-in browser with the editing key) guards it instead.
  if (request.method === 'GET' && path === '/api/google/callback') return finishSignIn(request, env)

  if (!(await hasSession(env, request))) return json({ error: 'Locked' }, 401)

  if (request.method === 'GET' && path === '/api/lists') return getLists(env)
  if (request.method === 'GET' && path === '/api/todos') return getTodos(env, new URL(request.url).searchParams.get('list'))
  if (request.method === 'GET' && path === '/api/recurring') return getRecurring(env)
  if (request.method === 'GET' && path === '/api/notes') return getNotes(env)
  if (request.method === 'GET' && path === '/api/headline') return getHeadline(env)
  if (request.method === 'GET' && path === '/api/google/status') return googleStatus(env)
  if (request.method === 'GET' && path === '/api/google/today') return googleDay(env, todaysEvents)
  if (request.method === 'GET' && path === '/api/google/tomorrow') return googleDay(env, tomorrowsEvents)

  const denied = await checkKey(request, env)
  if (denied) return denied

  if (request.method === 'GET' && path === '/api/key-check') return json({ ok: true })
  if (request.method === 'POST' && path === '/api/items') return addItem(request, env)

  const removeMatch = path.match(/^\/api\/items\/(\d+)$/)
  if (request.method === 'DELETE' && removeMatch) return removeItem(Number(removeMatch[1]), env)

  if (request.method === 'POST' && path === '/api/todos') return addTodo(request, env)
  const todoMatch = path.match(/^\/api\/todos\/(\d+)$/)
  if (request.method === 'DELETE' && todoMatch) return removeTodo(Number(todoMatch[1]), env)

  if (request.method === 'PUT' && path === '/api/notes') return saveNotes(request, env)
  if (request.method === 'PUT' && path === '/api/headline') return saveHeadline(request, env)
  if (request.method === 'POST' && path === '/api/google/start') return googleStart(env)
  if (request.method === 'POST' && path === '/api/google/events') return googleAddEvent(request, env)
  if (request.method === 'POST' && path === '/api/google/disconnect') {
    await disconnect(env)
    return json({ ok: true })
  }

  if (request.method === 'POST' && path === '/api/recurring') return addRecurring(request, env)
  const recurringMatch = path.match(/^\/api\/recurring\/(\d+)$/)
  if (request.method === 'PUT' && recurringMatch) return checkRecurring(Number(recurringMatch[1]), request, env)
  if (request.method === 'DELETE' && recurringMatch) return removeRecurring(Number(recurringMatch[1]), env)

  return json({ error: 'Not found' }, 404)
}

/** Every list as { anime: [...], movies: [...], ... }, newest first. */
async function getLists(env: Env): Promise<Response> {
  const { results } = await env.DB.prepare('SELECT id, list, title FROM items ORDER BY id DESC').all<Item>()
  const lists = Object.fromEntries(LISTS.map((name) => [name, [] as Omit<Item, 'list'>[]]))
  for (const { id, list, title } of results) lists[list]?.push({ id, title })
  return json(lists)
}

async function addItem(request: Request, env: Env): Promise<Response> {
  const body = await request.json<{ list?: string; title?: string }>().catch(() => ({}) as Record<string, undefined>)
  const title = body.title?.trim() ?? ''
  if (!isListName(body.list)) return json({ error: 'Unknown list' }, 400)
  if (!title || title.length > MAX_TITLE_LENGTH) return json({ error: 'Title must be 1 to 200 characters' }, 400)

  const added = await env.DB.prepare('INSERT OR IGNORE INTO items (list, title) VALUES (?, ?) RETURNING id')
    .bind(body.list, title)
    .first<{ id: number }>()
  if (!added) return json({ error: 'Already on the list' }, 409)
  return json({ id: added.id, list: body.list, title }, 201)
}

async function removeItem(id: number, env: Env): Promise<Response> {
  const { meta } = await env.DB.prepare('DELETE FROM items WHERE id = ?').bind(id).run()
  if (meta.changes === 0) return json({ error: 'Not found' }, 404)
  return json({ ok: true })
}

/** The plain to-do list and the shopping list share the todos table; `list` says which. */
type TodoList = 'todo' | 'shopping'

function todoList(value: unknown): TodoList | null {
  if (value === undefined || value === null || value === 'todo') return 'todo'
  return value === 'shopping' ? 'shopping' : null
}

async function getTodos(env: Env, listParam: string | null): Promise<Response> {
  const list = todoList(listParam)
  if (!list) return json({ error: 'Unknown list' }, 400)
  const { results } = await env.DB.prepare('SELECT id, title FROM todos WHERE list = ? ORDER BY id').bind(list).all<{ id: number; title: string }>()
  return json(results)
}

async function addTodo(request: Request, env: Env): Promise<Response> {
  const body = await request.json<{ title?: string; list?: string }>().catch(() => ({}) as Record<string, undefined>)
  const title = body.title?.trim() ?? ''
  const list = todoList(body.list)
  if (!list) return json({ error: 'Unknown list' }, 400)
  if (!title || title.length > MAX_TITLE_LENGTH) return json({ error: 'An item must be 1 to 200 characters' }, 400)

  const added = await env.DB.prepare('INSERT INTO todos (title, list) VALUES (?, ?) RETURNING id').bind(title, list).first<{ id: number }>()
  return json({ id: added?.id, title, list }, 201)
}

async function removeTodo(id: number, env: Env): Promise<Response> {
  const { meta } = await env.DB.prepare('DELETE FROM todos WHERE id = ?').bind(id).run()
  if (meta.changes === 0) return json({ error: 'Not found' }, 404)
  return json({ ok: true })
}

type Period = 'daily' | 'weekly'

/** Today's date in Los Angeles, like 2026-12-15. */
function todayInLosAngeles(): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Los_Angeles' }).format(new Date())
}

/** The Monday that starts this week in Los Angeles, like 2026-12-14. */
function thisMondayInLosAngeles(): string {
  const today = new Date(`${todayInLosAngeles()}T00:00:00Z`)
  const daysSinceMonday = (today.getUTCDay() + 6) % 7
  today.setUTCDate(today.getUTCDate() - daysSinceMonday)
  return today.toISOString().slice(0, 10)
}

/**
 * The day (daily) or week (weekly) a tick counts for. A tick from an earlier one doesn't count,
 * so daily items uncheck at midnight and weekly items at midnight going into Monday.
 */
function currentPeriodKey(period: Period): string {
  return period === 'weekly' ? thisMondayInLosAngeles() : todayInLosAngeles()
}

async function getRecurring(env: Env): Promise<Response> {
  const { results } = await env.DB.prepare('SELECT id, title, period, checked_on FROM recurring ORDER BY id').all<{
    id: number
    title: string
    period: Period
    checked_on: string | null
  }>()
  return json(
    results.map(({ id, title, period, checked_on }) => ({ id, title, period, checked: checked_on === currentPeriodKey(period) })),
  )
}

async function addRecurring(request: Request, env: Env): Promise<Response> {
  const body = await request.json<{ title?: string; period?: string }>().catch(() => ({}) as Record<string, undefined>)
  const title = body.title?.trim() ?? ''
  if (body.period !== 'daily' && body.period !== 'weekly') return json({ error: 'Period must be daily or weekly' }, 400)
  if (!title || title.length > MAX_TITLE_LENGTH) return json({ error: 'A to-do must be 1 to 200 characters' }, 400)

  const added = await env.DB.prepare('INSERT INTO recurring (title, period) VALUES (?, ?) RETURNING id')
    .bind(title, body.period)
    .first<{ id: number }>()
  return json({ id: added?.id, title, period: body.period, checked: false }, 201)
}

/** Checks a recurring to-do for this day or week, or unchecks it. */
async function checkRecurring(id: number, request: Request, env: Env): Promise<Response> {
  const body = await request.json<{ checked?: unknown }>().catch(() => ({}) as Record<string, undefined>)
  const checked = body.checked === true
  const { meta } = await env.DB.prepare(
    `UPDATE recurring SET checked_on = CASE WHEN ? THEN (CASE period WHEN 'weekly' THEN ? ELSE ? END) END WHERE id = ?`,
  )
    .bind(checked ? 1 : 0, thisMondayInLosAngeles(), todayInLosAngeles(), id)
    .run()
  if (meta.changes === 0) return json({ error: 'Not found' }, 404)
  return json({ ok: true })
}

async function removeRecurring(id: number, env: Env): Promise<Response> {
  const { meta } = await env.DB.prepare('DELETE FROM recurring WHERE id = ?').bind(id).run()
  if (meta.changes === 0) return json({ error: 'Not found' }, 404)
  return json({ ok: true })
}

const MAX_NOTES_LENGTH = 50_000

async function getNotes(env: Env): Promise<Response> {
  const row = await env.DB.prepare('SELECT body FROM notes WHERE id = 1').first<{ body: string }>()
  return json({ body: row?.body ?? '' })
}

async function saveNotes(request: Request, env: Env): Promise<Response> {
  const body = await request.json<{ body?: unknown }>().catch(() => ({}) as Record<string, undefined>)
  if (typeof body.body !== 'string') return json({ error: 'Notes must be text' }, 400)
  if (body.body.length > MAX_NOTES_LENGTH) return json({ error: 'Notes can be up to 50,000 characters' }, 400)

  await env.DB.prepare(
    `INSERT INTO notes (id, body, updated_at) VALUES (1, ?, datetime('now'))
     ON CONFLICT (id) DO UPDATE SET body = excluded.body, updated_at = excluded.updated_at`,
  )
    .bind(body.body)
    .run()
  return json({ ok: true })
}

const MAX_HEADLINE_LENGTH = 300

async function getHeadline(env: Env): Promise<Response> {
  const row = await env.DB.prepare('SELECT body FROM headline WHERE id = 1').first<{ body: string }>()
  return json({ body: row?.body ?? '' })
}

async function saveHeadline(request: Request, env: Env): Promise<Response> {
  const body = await request.json<{ body?: unknown }>().catch(() => ({}) as Record<string, undefined>)
  if (typeof body.body !== 'string') return json({ error: 'The note must be text' }, 400)
  const text = body.body.trim()
  if (text.length > MAX_HEADLINE_LENGTH) return json({ error: 'The note can be up to 300 characters' }, 400)

  await env.DB.prepare(
    `INSERT INTO headline (id, body, updated_at) VALUES (1, ?, datetime('now'))
     ON CONFLICT (id) DO UPDATE SET body = excluded.body, updated_at = excluded.updated_at`,
  )
    .bind(text)
    .run()
  return json({ ok: true, body: text })
}

async function googleStatus(env: Env): Promise<Response> {
  return json({ configured: isConfigured(env), connected: await isConnected(env), canAdd: await canAddEvents(env) })
}

/** Adds one event to the calendar from the "Add to calendar" card. */
async function googleAddEvent(request: Request, env: Env): Promise<Response> {
  if (!isConfigured(env)) return json({ error: 'Google Calendar is not set up on the site yet' }, 503)
  const body = await request.json<Record<string, unknown>>().catch(() => ({}) as Record<string, unknown>)
  const checked = checkNewEvent(body)
  if (typeof checked === 'string') return json({ error: checked }, 400)

  const result = await addEvent(env, checked)
  if (result === 'disconnected') return json({ error: 'Connect Google Calendar first' }, 409)
  if (result === 'needs-reconnect') return json({ error: 'Reconnect Google Calendar to let the site add events', reconnect: true }, 409)
  return json({ ok: true }, 201)
}

/** The event to add, or what's wrong with it. Takes a date as MM/DD/YYYY and times as 24-hour HH:MM. */
function checkNewEvent(body: Record<string, unknown>): NewEvent | string {
  const text = (value: unknown) => (typeof value === 'string' ? value.trim() : '')
  const title = text(body.title)
  const location = text(body.location)
  const description = text(body.description)
  const date = usDateToIso(text(body.date))
  const start = clockTime(text(body.start))
  const end = clockTime(text(body.end))

  if (!title || title.length > MAX_TITLE_LENGTH) return 'The title must be 1 to 200 characters'
  if (!date) return 'Write the date as MM/DD/YYYY'
  if (!start || !end) return 'Write the times as 24-hour HH:MM, like 14:30'
  if (end <= start) return 'The end time must be after the start time'
  if (location.length > 300) return 'The location can be up to 300 characters'
  if (description.length > 5000) return 'The description can be up to 5,000 characters'
  return { title, date, start, end, location, description }
}

/** "12/5/2026" or "12/05/2026" -> "2026-12-05", or null if it isn't a real date. */
function usDateToIso(value: string): string | null {
  const match = value.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/)
  if (!match) return null
  const [month, day, year] = match.slice(1).map(Number)
  const date = new Date(Date.UTC(year, month - 1, day))
  if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) return null
  return date.toISOString().slice(0, 10)
}

/** "9:05" or "09:05" -> "09:05", or null if it isn't a 24-hour time. */
function clockTime(value: string): string | null {
  const match = value.match(/^([01]?\d|2[0-3]):([0-5]\d)$/)
  return match ? `${match[1].padStart(2, '0')}:${match[2]}` : null
}

async function googleDay(env: Env, eventsFor: typeof todaysEvents): Promise<Response> {
  if (!isConfigured(env)) return json({ connected: false, events: [] })
  const events = await eventsFor(env)
  if (events === 'disconnected') return json({ connected: false, events: [] })
  return json({ connected: true, events })
}

async function googleStart(env: Env): Promise<Response> {
  if (!isConfigured(env)) return json({ error: 'Add GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET to the Worker first' }, 503)
  const { url, cookie } = await startSignIn(env)
  return json({ url }, 200, { 'Set-Cookie': cookie })
}

/** Checks the keypad code and, if right, gives this browser a session cookie. */
async function unlock(request: Request, env: Env): Promise<Response> {
  if (!env.KEYPAD_CODE) return json({ error: 'The keypad code is not set up on the site yet' }, 503)
  const body = await request.json<{ code?: unknown }>().catch(() => ({}) as Record<string, undefined>)
  const typed = typeof body.code === 'string' ? body.code : ''

  const result = await tryKey(env, request, 'unlock', typed, env.KEYPAD_CODE)
  if (result.outcome !== 'right') return refusal(result, 'Wrong code')
  return json({ unlocked: true }, 200, { 'Set-Cookie': await startSession(env) })
}

/** A 401, 429 or 503 response when the request can't write, or null when it can. */
async function checkKey(request: Request, env: Env): Promise<Response | null> {
  if (!env.WRITE_KEY) return json({ error: 'The WRITE_KEY secret is not set on the Worker yet' }, 503)
  const sent = request.headers.get('Authorization')?.replace(/^Bearer /, '') ?? ''
  const result = await tryKey(env, request, 'write', sent, env.WRITE_KEY)
  return result.outcome === 'right' ? null : refusal(result, 'Wrong editing key')
}

/** The answer to a wrong or locked-out try. */
function refusal(result: Exclude<TryResult, { outcome: 'right' }>, wrongMessage: string): Response {
  if (result.outcome === 'wrong') return json({ error: wrongMessage, triesLeft: result.triesLeft }, 401)
  const minutes = Math.ceil(result.retryAfterSeconds / 60)
  const reason = result.siteWide ? 'Too many keypad tries on the site this hour.' : 'Too many wrong tries.'
  return json(
    { error: `${reason} Try again in ${minutes} minute${minutes === 1 ? '' : 's'}.`, retryAfterSeconds: result.retryAfterSeconds },
    429,
    { 'Retry-After': String(result.retryAfterSeconds) },
  )
}

function isListName(value: unknown): value is ListName {
  return LISTS.includes(value as ListName)
}

function json(data: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return Response.json(data, { status, headers: { 'Cache-Control': 'no-store', ...headers } })
}

/** The same security headers public/_headers gives the page, for every /api answer. */
const SECURITY_HEADERS: Record<string, string> = {
  'Content-Security-Policy': "default-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'",
  'Strict-Transport-Security': 'max-age=31536000; includeSubDomains',
  'X-Frame-Options': 'DENY',
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'no-referrer',
  'Cross-Origin-Opener-Policy': 'same-origin',
}

function withSecurityHeaders(response: Response): Response {
  const secured = new Response(response.body, response)
  for (const [name, value] of Object.entries(SECURITY_HEADERS)) secured.headers.set(name, value)
  return secured
}
