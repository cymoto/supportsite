import { useCallback, useEffect, useState } from 'react'
import { announceDailyChange, onDailyChange } from './dailyChanges'
import { QuickAddForm } from './QuickAddForm'
import {
  addRecurring,
  loadRecurring,
  recurringSectionId,
  removeRecurring,
  setRecurringChecked,
  type Period,
  type RecurringTodo,
} from './lists'

const TITLES: Record<Period, string> = { daily: 'Daily to do', weekly: 'Weekly to do' }
const EMPTY_TEXT: Record<Period, string> = { daily: 'No daily to-dos yet.', weekly: 'No weekly to-dos yet.' }

/**
 * The daily or weekly to-dos. Ticking one crosses it out. Daily ones uncheck themselves at midnight,
 * weekly ones at midnight going into Monday, Los Angeles time (the server only counts a tick made
 * this day or week). The x removes it for good.
 */
export function RecurringSection({ period, writeKey }: { period: Period; writeKey: string }) {
  const [items, setItems] = useState<RecurringTodo[] | null>(null)
  const [loadError, setLoadError] = useState('')

  const reload = useCallback(() => {
    loadRecurring(period)
      .then((loaded) => {
        setItems(loaded)
        setLoadError('')
      })
      .catch((error: Error) => setLoadError(error.message))
  }, [period])

  useEffect(reload, [reload])
  useReloadWhenShownAgain(reload)
  useEffect(() => (period === 'daily' ? onDailyChange(reload) : undefined), [period, reload])

  /** Loads again, and tells the card row at the top when the daily list changed. */
  const changed = useCallback(() => {
    reload()
    if (period === 'daily') announceDailyChange()
  }, [period, reload])

  return (
    <section className="list-section" id={recurringSectionId(period)}>
      <h2>{TITLES[period]}</h2>
      {writeKey && (
        <QuickAddForm placeholder={`Add to ${TITLES[period]}`} onAdd={(title) => addRecurring(title, period, writeKey).then(changed)} />
      )}
      {loadError && <p className="error">Couldn't load this list: {loadError}</p>}
      {!items && !loadError && <p className="soft">Loading...</p>}
      {items && items.length === 0 && <p className="soft">{EMPTY_TEXT[period]}</p>}
      {items && items.length > 0 && (
        <ul className="list">
          {items.map((item) => (
            <RecurringRow key={item.id} item={item} period={period} writeKey={writeKey} onChange={changed} />
          ))}
        </ul>
      )}
    </section>
  )
}

/** One recurring to-do: a box that crosses it out for today, and an x that removes it. */
type RowProps = { item: RecurringTodo; period: Period; writeKey: string; onChange: () => void }

function RecurringRow({ item, period, writeKey, onChange }: RowProps) {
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
          aria-label={`Remove ${item.title} from ${TITLES[period]}`}
        >
          ×
        </button>
      )}
    </li>
  )
}

/** Loads the list again when you come back to the tab, so a new day or week shows everything unchecked. */
function useReloadWhenShownAgain(reload: () => void) {
  useEffect(() => {
    function onVisible() {
      if (document.visibilityState === 'visible') reload()
    }
    document.addEventListener('visibilitychange', onVisible)
    return () => document.removeEventListener('visibilitychange', onVisible)
  }, [reload])
}
