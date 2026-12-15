// The to-do lists show in two places: the card rows near the top and the sections at the bottom.
// When one place changes a list, it announces it so the other place loads that list again.

export type TodoKind = 'daily' | 'weekly' | 'todo'

const EVENT_NAME = 'todos-changed'

export function announceTodoChange(kind: TodoKind): void {
  window.dispatchEvent(new CustomEvent<TodoKind>(EVENT_NAME, { detail: kind }))
}

/** Calls `reload` whenever another place changes the `kind` list. Returns a cleanup function. */
export function onTodoChange(kind: TodoKind, reload: () => void): () => void {
  const listener = (event: Event) => {
    if ((event as CustomEvent<TodoKind>).detail === kind) reload()
  }
  window.addEventListener(EVENT_NAME, listener)
  return () => window.removeEventListener(EVENT_NAME, listener)
}
