// Everything about the watch/read lists: their shape, their sections,
// and the calls to the lists database (the Worker's /api routes).

export type ListItem = {
  id: number
  title: string
}

export type ListKey = 'anime' | 'tv' | 'movies' | 'manga' | 'books'

export type Lists = Record<ListKey, ListItem[]>

export type ListSection = {
  key: ListKey
  label: string
  /** What the top suggestion says, e.g. "Watch an anime". Leave out to keep it out of suggestions. */
  activity?: string
}

/** The sections, in page order. */
export const listSections: ListSection[] = [
  { key: 'anime', label: 'Anime', activity: 'Watch an anime' },
  { key: 'tv', label: 'TV', activity: 'Watch a TV show' },
  { key: 'movies', label: 'Movies', activity: 'Watch a movie' },
  { key: 'manga', label: 'Manga', activity: 'Read a manga' },
  { key: 'books', label: 'Books' },
]

/** Loads every list from the database. */
export async function loadLists(): Promise<Lists> {
  return callApi<Lists>('/api/lists')
}

/** Adds a title to a list. Throws with "Already on the list" for a repeat. */
export async function addItem(list: ListKey, title: string, key: string): Promise<void> {
  await callApi('/api/items', key, { method: 'POST', body: JSON.stringify({ list, title }) })
}

/** Removes one item for good. */
export async function removeItem(id: number, key: string): Promise<void> {
  await callApi(`/api/items/${id}`, key, { method: 'DELETE' })
}

/** Checks an editing key with the database. Returns '' if it's right, or why it was refused. */
export async function checkWriteKey(key: string): Promise<string> {
  try {
    await callApi('/api/key-check', key)
    return ''
  } catch (error) {
    return error instanceof Error ? error.message : "That key didn't work."
  }
}

/** The titles whose name contains the search text (any case). */
export function matching(items: ListItem[], search: string): ListItem[] {
  const wanted = search.trim().toLowerCase()
  return items.filter((item) => item.title.toLowerCase().includes(wanted))
}

/** The id that a section's heading uses, so buttons can jump to it. */
export function sectionId(key: ListKey): string {
  return `list-${key}`
}

export type Todo = ListItem

/** The plain to-do list, or the shopping list (which works the same way). */
export type TodoList = 'todo' | 'shopping'

/** The ids of the to-do and shopping sections, so a button can jump to them. */
export const todoSectionId = 'todo'
export const shoppingSectionId = 'shopping'

/** Loads the to-do list (or the shopping list), oldest first. */
export async function loadTodos(list: TodoList = 'todo'): Promise<Todo[]> {
  return callApi<Todo[]>(`/api/todos?list=${list}`)
}

export async function addTodo(title: string, key: string, list: TodoList = 'todo'): Promise<void> {
  await callApi('/api/todos', key, { method: 'POST', body: JSON.stringify({ title, list }) })
}

/** Checks a to-do off, which deletes it. */
export async function removeTodo(id: number, key: string): Promise<void> {
  await callApi(`/api/todos/${id}`, key, { method: 'DELETE' })
}

/** Daily to-dos uncheck at midnight; weekly ones at midnight going into Monday (Los Angeles time). */
export type Period = 'daily' | 'weekly'

export type RecurringTodo = ListItem & { period: Period; checked: boolean }

/** The id of each recurring section, so buttons can jump to it. */
export function recurringSectionId(period: Period): string {
  return `${period}-todo`
}

/** Loads one period's to-dos. `checked` is true only for a tick made this day or week. */
export async function loadRecurring(period: Period): Promise<RecurringTodo[]> {
  const all = await callApi<RecurringTodo[]>('/api/recurring')
  return all.filter((item) => item.period === period)
}

export async function addRecurring(title: string, period: Period, key: string): Promise<void> {
  await callApi('/api/recurring', key, { method: 'POST', body: JSON.stringify({ title, period }) })
}

/** Checks or unchecks a recurring to-do for today. */
export async function setRecurringChecked(id: number, checked: boolean, key: string): Promise<void> {
  await callApi(`/api/recurring/${id}`, key, { method: 'PUT', body: JSON.stringify({ checked }) })
}

/** Takes a to-do off the recurring list for good. */
export async function removeRecurring(id: number, key: string): Promise<void> {
  await callApi(`/api/recurring/${id}`, key, { method: 'DELETE' })
}

/** The id of the notes section, so a button can jump to it. */
export const notesSectionId = 'notes'

export async function loadNotes(): Promise<string> {
  const data = await callApi<{ body: string }>('/api/notes')
  return data.body
}

export async function saveNotes(body: string, key: string): Promise<void> {
  await callApi('/api/notes', key, { method: 'PUT', body: JSON.stringify({ body }) })
}

export async function loadHeadline(): Promise<string> {
  const data = await callApi<{ body: string }>('/api/headline')
  return data.body
}

/** Saves the note at the top and returns it as stored (trimmed). */
export async function saveHeadline(body: string, key: string): Promise<string> {
  const data = await callApi<{ body: string }>('/api/headline', key, { method: 'PUT', body: JSON.stringify({ body }) })
  return data.body
}

export type CalendarEvent = {
  title: string
  allDay: boolean
  start: string
  end: string
  location?: string
}

/** canAdd is false for a connection made before the site could add events (it needs a reconnect). */
export type CalendarStatus = { configured: boolean; connected: boolean; canAdd: boolean }

/** What the "Add to calendar" card sends: date as MM/DD/YYYY, times as 24-hour HH:MM. */
export type NewCalendarEvent = {
  title: string
  date: string
  start: string
  end: string
  location: string
  description: string
}

/** Adds an event to Google Calendar. */
export async function addCalendarEvent(event: NewCalendarEvent, key: string): Promise<void> {
  await callApi('/api/google/events', key, { method: 'POST', body: JSON.stringify(event) })
}

export async function loadCalendarStatus(): Promise<CalendarStatus> {
  return callApi<CalendarStatus>('/api/google/status')
}

/** Today's events, or connected: false if Google dropped the connection. */
export async function loadTodaysEvents(): Promise<{ connected: boolean; events: CalendarEvent[] }> {
  return callApi('/api/google/today')
}

/** Tomorrow's events (Los Angeles day), or connected: false if Google dropped the connection. */
export async function loadTomorrowsEvents(): Promise<{ connected: boolean; events: CalendarEvent[] }> {
  return callApi('/api/google/tomorrow')
}

/** Where the Tomorrow button jumps to. */
export const tomorrowSectionId = 'tomorrow'

/** Asks the server for Google's sign-in address. */
export async function startCalendarSignIn(key: string): Promise<string> {
  const data = await callApi<{ url: string }>('/api/google/start', key, { method: 'POST' })
  return data.url
}

export async function disconnectCalendar(key: string): Promise<void> {
  await callApi('/api/google/disconnect', key, { method: 'POST' })
}

/** Calls the Worker and returns its JSON, or throws its error message. */
async function callApi<T = unknown>(path: string, key?: string, init: RequestInit = {}): Promise<T> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' }
  if (key) headers.Authorization = `Bearer ${key}`
  const response = await fetch(path, { ...init, headers })
  const data = await response.json().catch(() => ({}))
  // The session ran out: reload so the sign-in screen shows again.
  if (response.status === 401 && data.error === 'Locked') window.location.reload()
  if (!response.ok) throw new Error(data.error ?? `Request failed (${response.status})`)
  return data as T
}
