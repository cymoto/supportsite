import { useCallback, useEffect, useState } from 'react'
import { QuickAddForm } from './QuickAddForm'
import { announceTodoChange, onTodoChange } from './todoChanges'
import { addTodo, loadTodos, removeTodo, shoppingSectionId, todoSectionId, type Todo, type TodoList } from './lists'

const SETUP: Record<TodoList, { title: string; id: string; placeholder: string; empty: string }> = {
  todo: { title: 'To do', id: todoSectionId, placeholder: 'Add a to-do', empty: 'Nothing to do. Nice.' },
  shopping: { title: 'Shopping list', id: shoppingSectionId, placeholder: 'Add to the shopping list', empty: 'Nothing to buy.' },
}

/** The to-do list (or shopping list) near the bottom. Ticking a box removes that item. */
export function TodoSection({ writeKey, list = 'todo' }: { writeKey: string; list?: TodoList }) {
  const setup = SETUP[list]
  const [todos, setTodos] = useState<Todo[] | null>(null)
  const [loadError, setLoadError] = useState('')

  const reload = useCallback(() => {
    loadTodos(list)
      .then((loaded) => {
        setTodos(loaded)
        setLoadError('')
      })
      .catch((error: Error) => setLoadError(error.message))
  }, [list])

  useEffect(reload, [reload])
  // The card rows at the top only show the plain to-do list.
  useEffect(() => (list === 'todo' ? onTodoChange('todo', reload) : undefined), [list, reload])

  /** Loads again, and tells the card rows at the top that the to-do list changed. */
  const changed = useCallback(() => {
    reload()
    if (list === 'todo') announceTodoChange('todo')
  }, [list, reload])

  return (
    <section className="list-section" id={setup.id}>
      <h2>{setup.title}</h2>
      {writeKey && (
        <QuickAddForm placeholder={setup.placeholder} onAdd={(title) => addTodo(title, writeKey, list).then(changed)} />
      )}
      {loadError && <p className="error">Couldn't load the {setup.title.toLowerCase()}: {loadError}</p>}
      {!todos && !loadError && <p className="soft">Loading...</p>}
      {todos && todos.length === 0 && <p className="soft">{setup.empty}</p>}
      {todos && todos.length > 0 && (
        <ul className="list">
          {todos.map((todo) => (
            <TodoRow key={todo.id} todo={todo} writeKey={writeKey} onDone={changed} />
          ))}
        </ul>
      )}
    </section>
  )
}

/** One to-do. With editing on, its box checks it off for good. */
function TodoRow({ todo, writeKey, onDone }: { todo: Todo; writeKey: string; onDone: () => void }) {
  const [checking, setChecking] = useState(false)

  async function checkOff() {
    setChecking(true)
    try {
      await removeTodo(todo.id, writeKey)
      onDone()
    } catch (error) {
      window.alert(error instanceof Error ? error.message : 'Something went wrong')
      setChecking(false)
    }
  }

  return (
    <li className={checking ? 'todo-row checking' : 'todo-row'}>
      <label>
        {writeKey && <input type="checkbox" checked={checking} disabled={checking} onChange={checkOff} />}
        <span>{todo.title}</span>
      </label>
    </li>
  )
}
