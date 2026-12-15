// The Worker behind sup.cycat.dev.
// Requests to /api/* come here; everything else is the built page in ./dist.
//
//   GET    /api/lists        every list, newest first     (open)
//   GET    /api/key-check    is the editing key right?    (needs key)
//   POST   /api/items        add { list, title }          (needs key)
//   DELETE /api/items/:id    remove one item              (needs key)
//   GET    /api/todos        the to-do list, oldest first (open)
//   POST   /api/todos        add { title }                (needs key)
//   DELETE /api/todos/:id    check one off (deletes it)   (needs key)
//
// The editing key is the Worker secret WRITE_KEY. The page sends it as "Authorization: Bearer <key>".

type Env = {
  DB: D1Database
  WRITE_KEY?: string
}

const LISTS = ['anime', 'movies', 'manga', 'books'] as const
type ListName = (typeof LISTS)[number]

type Item = { id: number; list: ListName; title: string }

const MAX_TITLE_LENGTH = 200

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url)
    try {
      return await route(request, url.pathname, env)
    } catch (error) {
      console.error(error)
      return json({ error: 'Something went wrong' }, 500)
    }
  },
} satisfies ExportedHandler<Env>

async function route(request: Request, path: string, env: Env): Promise<Response> {
  if (request.method === 'GET' && path === '/api/lists') return getLists(env)
  if (request.method === 'GET' && path === '/api/todos') return getTodos(env)

  const denied = checkKey(request, env)
  if (denied) return denied

  if (request.method === 'GET' && path === '/api/key-check') return json({ ok: true })
  if (request.method === 'POST' && path === '/api/items') return addItem(request, env)

  const removeMatch = path.match(/^\/api\/items\/(\d+)$/)
  if (request.method === 'DELETE' && removeMatch) return removeItem(Number(removeMatch[1]), env)

  if (request.method === 'POST' && path === '/api/todos') return addTodo(request, env)
  const todoMatch = path.match(/^\/api\/todos\/(\d+)$/)
  if (request.method === 'DELETE' && todoMatch) return removeTodo(Number(todoMatch[1]), env)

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

async function getTodos(env: Env): Promise<Response> {
  const { results } = await env.DB.prepare('SELECT id, title FROM todos ORDER BY id').all<{ id: number; title: string }>()
  return json(results)
}

async function addTodo(request: Request, env: Env): Promise<Response> {
  const body = await request.json<{ title?: string }>().catch(() => ({}) as Record<string, undefined>)
  const title = body.title?.trim() ?? ''
  if (!title || title.length > MAX_TITLE_LENGTH) return json({ error: 'A to-do must be 1 to 200 characters' }, 400)

  const added = await env.DB.prepare('INSERT INTO todos (title) VALUES (?) RETURNING id').bind(title).first<{ id: number }>()
  return json({ id: added?.id, title }, 201)
}

async function removeTodo(id: number, env: Env): Promise<Response> {
  const { meta } = await env.DB.prepare('DELETE FROM todos WHERE id = ?').bind(id).run()
  if (meta.changes === 0) return json({ error: 'Not found' }, 404)
  return json({ ok: true })
}

/** A 401 or 503 response when the request can't write, or null when it can. */
function checkKey(request: Request, env: Env): Response | null {
  if (!env.WRITE_KEY) return json({ error: 'The WRITE_KEY secret is not set on the Worker yet' }, 503)
  const sent = request.headers.get('Authorization')?.replace(/^Bearer /, '') ?? ''
  if (!sameText(sent, env.WRITE_KEY)) return json({ error: 'Wrong editing key' }, 401)
  return null
}

/** Compares two strings in constant time, so the key can't be guessed by timing. */
function sameText(a: string, b: string): boolean {
  const encoder = new TextEncoder()
  const left = encoder.encode(a)
  const right = encoder.encode(b)
  if (left.length !== right.length) return false
  return crypto.subtle.timingSafeEqual(left, right)
}

function isListName(value: unknown): value is ListName {
  return LISTS.includes(value as ListName)
}

function json(data: unknown, status = 200): Response {
  return Response.json(data, { status, headers: { 'Cache-Control': 'no-store' } })
}
