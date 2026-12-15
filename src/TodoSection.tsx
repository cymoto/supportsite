import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { addTodo, loadTodos, removeTodo, todoSectionId, type Todo } from './lists'

/** The to-do list at the very bottom. Ticking a box removes that to-do. */
export function TodoSection({ writeKey }: { writeKey: string }) {
  const [todos, setTodos] = useState<Todo[] | null>(null)
  const [loadError, setLoadError] = useState('')

  const reload = useCallback(() => {
    loadTodos()
      .then((loaded) => {
        setTodos(loaded)
        setLoadError('')
      })
      .catch((error: Error) => setLoadError(error.message))
  }, [])

  useEffect(reload, [reload])

  return (
    <section className="list-section" id={todoSectionId}>
      <h2>To do</h2>
      {writeKey && <AddTodoForm writeKey={writeKey} onAdded={reload} />}
      {loadError && <p className="error">Couldn't load the to-do list: {loadError}</p>}
      {!todos && !loadError && <p className="soft">Loading...</p>}
      {todos && todos.length === 0 && <p className="soft">Nothing to do. Nice.</p>}
      {todos && todos.length > 0 && (
        <ul className="list">
          {todos.map((todo) => (
            <TodoRow key={todo.id} todo={todo} writeKey={writeKey} onDone={reload} />
          ))}
        </ul>
      )}
    </section>
  )
}

function AddTodoForm({ writeKey, onAdded }: { writeKey: string; onAdded: () => void }) {
  const [title, setTitle] = useState('')
  const [problem, setProblem] = useState('')
  const [saving, setSaving] = useState(false)

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (!title.trim()) return
    setSaving(true)
    try {
      await addTodo(title, writeKey)
      setTitle('')
      setProblem('')
      onAdded()
    } catch (error) {
      setProblem(error instanceof Error ? error.message : 'Something went wrong')
    }
    setSaving(false)
  }

  return (
    <form className="add-form" onSubmit={submit}>
      <input
        className="text-box"
        value={title}
        onChange={(event) => setTitle(event.target.value)}
        placeholder="Add a to-do"
        aria-label="Add a to-do"
        maxLength={200}
      />
      <button className="small-button" disabled={saving}>
        Add
      </button>
      {problem && <p className="error">{problem}</p>}
    </form>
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
