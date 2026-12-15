import { useCallback, useEffect, useState } from 'react'
import { addRecurring, addTodo, loadRecurring, loadTodos, recurringSectionId, removeTodo, setRecurringChecked, todoSectionId } from './lists'
import { QuickAddDialog } from './QuickAddDialog'
import { announceTodoChange, onTodoChange, type TodoKind } from './todoChanges'
import { savedWriteKey } from './writeKey'

/** What a card row needs to know about one of the to-do lists. */
type RowSource = {
  kind: TodoKind
  title: string
  /** The list's section at the bottom; the row's header jumps there. */
  sectionId: string
  allDoneText: string
  /** The cards still to do, plus whether the list has anything in it at all. */
  load: () => Promise<{ open: CardItem[]; total: number }>
  /** Adds a new one, from the + button's pop-up. */
  add: (title: string, key: string) => Promise<void>
  emptyText: string
  /** Checks one off: crossed out for the day or week, or removed for a plain to-do. */
  finish: (id: number, key: string) => Promise<void>
}

type CardItem = { id: number; title: string }

const SOURCES: RowSource[] = [
  {
    kind: 'daily',
    title: 'Daily to do',
    sectionId: recurringSectionId('daily'),
    add: (title, key) => addRecurring(title, 'daily', key),
    emptyText: 'No daily to-dos yet.',
    allDoneText: 'All done for today.',
    load: () => loadRecurring('daily').then(openRecurring),
    finish: (id, key) => setRecurringChecked(id, true, key),
  },
  {
    kind: 'weekly',
    title: 'Weekly to do',
    sectionId: recurringSectionId('weekly'),
    add: (title, key) => addRecurring(title, 'weekly', key),
    emptyText: 'No weekly to-dos yet.',
    allDoneText: 'All done this week.',
    load: () => loadRecurring('weekly').then(openRecurring),
    finish: (id, key) => setRecurringChecked(id, true, key),
  },
  {
    kind: 'todo',
    title: 'To do',
    sectionId: todoSectionId,
    add: (title, key) => addTodo(title, key),
    emptyText: 'Nothing to do. Nice.',
    allDoneText: '',
    load: () => loadTodos().then((todos) => ({ open: todos, total: todos.length })),
    finish: (id, key) => removeTodo(id, key),
  },
]

function openRecurring(items: { id: number; title: string; checked: boolean }[]) {
  return { open: items.filter((item) => !item.checked), total: items.length }
}

/** Three sideways rows of cards under the calendar: Daily to do, Weekly to do, then To do. */
export function TodoCardRows() {
  return (
    <>
      {SOURCES.map((source) => (
        <CardRow key={source.kind} source={source} />
      ))}
    </>
  )
}

/**
 * One row of cards. Click a card once to mark it with a red X (Undo at its top right clears it);
 * click it again to check it off. Scrolls sideways when the cards don't fit.
 */
function CardRow({ source }: { source: RowSource }) {
  const [items, setItems] = useState<{ open: CardItem[]; total: number } | null>(null)
  const [marked, setMarked] = useState<Set<number>>(new Set())
  const [problem, setProblem] = useState('')
  const [adding, setAdding] = useState(false)

  async function quickAdd(title: string, key: string) {
    await source.add(title, key)
    reload()
    announceTodoChange(source.kind)
  }

  const reload = useCallback(() => {
    source.load().then(setItems).catch(() => setItems({ open: [], total: 0 }))
  }, [source])

  useEffect(reload, [reload])
  useEffect(() => onTodoChange(source.kind, reload), [source.kind, reload])

  function setMark(id: number, on: boolean) {
    const next = new Set(marked)
    if (on) next.add(id)
    else next.delete(id)
    setMarked(next)
  }

  async function press(item: CardItem) {
    if (!marked.has(item.id)) return setMark(item.id, true)
    const key = savedWriteKey()
    if (!key) return setProblem('Turn on editing at the lists below to check these off.')
    try {
      await source.finish(item.id, key)
      setProblem('')
      setMark(item.id, false)
      reload()
      announceTodoChange(source.kind)
    } catch (error) {
      setProblem(error instanceof Error ? error.message : "Couldn't check it off")
    }
  }

  if (!items) return null

  return (
    <section className="calendar todo-cards">
      <div className="calendar-head">
        <p className="eyebrow">
          <a className="eyebrow-link" href={`#${source.sectionId}`}>
            {source.title}
          </a>
        </p>
        <button className="plus-button" onClick={() => setAdding(true)} aria-label={`Add to ${source.title}`}>
          +
        </button>
      </div>
      <QuickAddDialog open={adding} listName={source.title} onAdd={quickAdd} onClose={() => setAdding(false)} />
      {items.total === 0 ? (
        <p className="soft">{source.emptyText}</p>
      ) : items.open.length === 0 ? (
        <p className="soft">{source.allDoneText}</p>
      ) : (
        <ul className="event-row">
          {items.open.map((item) => (
            <TodoCard
              key={item.id}
              item={item}
              marked={marked.has(item.id)}
              onPress={() => press(item)}
              onUndo={() => setMark(item.id, false)}
            />
          ))}
        </ul>
      )}
      {problem && <p className="soft calendar-problem">{problem}</p>}
    </section>
  )
}

type TodoCardProps = { item: CardItem; marked: boolean; onPress: () => void; onUndo: () => void }

/** One card. The Undo button sits beside the card button (buttons can't hold buttons). */
function TodoCard({ item, marked, onPress, onUndo }: TodoCardProps) {
  return (
    <li className="todo-card-slot">
      <button
        className={marked ? 'card event-card todo-card marked' : 'card event-card todo-card'}
        onClick={onPress}
        aria-label={marked ? `Check off ${item.title}` : `Mark ${item.title}`}
      >
        <span className="event-title">{item.title}</span>
      </button>
      {marked && (
        <button className="undo-mark" onClick={onUndo} aria-label={`Undo the X on ${item.title}`}>
          Undo
        </button>
      )}
    </li>
  )
}
