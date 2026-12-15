import { useCallback, useEffect, useState } from 'react'
import { QuickAddForm } from './QuickAddForm'
import {
  addRecurring,
  loadRecurring,
  recurringSectionId,
  removeRecurring,
  setRecurringChecked,
  type RecurringTodo,
} from './lists'

/**
 * The recurring to-dos. Ticking one crosses it out for today; everything unchecks itself
 * at midnight Los Angeles time (the server only counts a tick made today). The x removes it for good.
 */
export function RecurringSection({ writeKey }: { writeKey: string }) {
  const [items, setItems] = useState<RecurringTodo[] | null>(null)
  const [loadError, setLoadError] = useState('')

  const reload = useCallback(() => {
    loadRecurring()
      .then((loaded) => {
        setItems(loaded)
        setLoadError('')
      })
      .catch((error: Error) => setLoadError(error.message))
  }, [])

  useEffect(reload, [reload])
  useReloadWhenShownAgain(reload)

  return (
    <section className="list-section" id={recurringSectionId}>
      <h2>Recurring to-do</h2>
      {writeKey && (
        <QuickAddForm placeholder="Add a recurring to-do" onAdd={(title) => addRecurring(title, writeKey).then(reload)} />
      )}
      {loadError && <p className="error">Couldn't load the recurring list: {loadError}</p>}
      {!items && !loadError && <p className="soft">Loading...</p>}
      {items && items.length === 0 && <p className="soft">Nothing recurring yet.</p>}
      {items && items.length > 0 && (
        <ul className="list">
          {items.map((item) => (
            <RecurringRow key={item.id} item={item} writeKey={writeKey} onChange={reload} />
          ))}
        </ul>
      )}
    </section>
  )
}

/** One recurring to-do: a box that crosses it out for today, and an x that removes it. */
function RecurringRow({ item, writeKey, onChange }: { item: RecurringTodo; writeKey: string; onChange: () => void }) {
  const [busy, setBusy] = useState(false)

  async function run(change: () => Promise<void>) {
    setBusy(true)
    try {
      await change()
      onChange()
    } catch (error) {
      window.alert(error instanceof Error ? error.message : 'Something went wrong')
    }
    setBusy(false)
  }

  return (
    <li className={item.checked ? 'todo-row list-row done' : 'todo-row list-row'}>
      <label>
        {writeKey && (
          <input
            type="checkbox"
            checked={item.checked}
            disabled={busy}
            onChange={(event) => run(() => setRecurringChecked(item.id, event.target.checked, writeKey))}
          />
        )}
        <span>{item.title}</span>
      </label>
      {writeKey && (
        <button
          className="small-button remove-x"
          disabled={busy}
          onClick={() => run(() => removeRecurring(item.id, writeKey))}
          aria-label={`Remove ${item.title} from the recurring list`}
        >
          ×
        </button>
      )}
    </li>
  )
}

/** Loads the list again when you come back to the tab, so a new day shows everything unchecked. */
function useReloadWhenShownAgain(reload: () => void) {
  useEffect(() => {
    function onVisible() {
      if (document.visibilityState === 'visible') reload()
    }
    document.addEventListener('visibilitychange', onVisible)
    return () => document.removeEventListener('visibilitychange', onVisible)
  }, [reload])
}
