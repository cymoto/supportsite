import { useCallback, useEffect, useState } from 'react'
import { announceDailyChange, onDailyChange } from './dailyChanges'
import { loadRecurring, setRecurringChecked, type RecurringTodo } from './lists'
import { savedWriteKey } from './writeKey'

/**
 * Today's unchecked Daily to-dos as a sideways row of cards.
 * Click a card once to mark it with a red X; click it again to check it off for today.
 */
export function DailyCardRow() {
  const [items, setItems] = useState<RecurringTodo[] | null>(null)
  const [marked, setMarked] = useState<Set<number>>(new Set())
  const [problem, setProblem] = useState('')

  const reload = useCallback(() => {
    loadRecurring('daily')
      .then(setItems)
      .catch(() => setItems([]))
  }, [])

  useEffect(reload, [reload])
  useEffect(() => onDailyChange(reload), [reload])

  async function press(item: RecurringTodo) {
    if (!marked.has(item.id)) return setMarked(new Set(marked).add(item.id))
    const key = savedWriteKey()
    if (!key) return setProblem('Turn on editing at the lists below to check these off.')
    try {
      await setRecurringChecked(item.id, true, key)
      setProblem('')
      reload()
      announceDailyChange()
    } catch (error) {
      setProblem(error instanceof Error ? error.message : "Couldn't check it off")
    }
  }

  if (!items || items.length === 0) return null
  const open = items.filter((item) => !item.checked)

  return (
    <section className="calendar daily-cards">
      <p className="eyebrow">Daily to do</p>
      {open.length === 0 ? (
        <p className="soft">All done for today.</p>
      ) : (
        <ul className="event-row">
          {open.map((item) => (
            <li key={item.id}>
              <button
                className={marked.has(item.id) ? 'card event-card daily-card marked' : 'card event-card daily-card'}
                onClick={() => press(item)}
                aria-label={marked.has(item.id) ? `Check off ${item.title}` : `Mark ${item.title}`}
              >
                <span className="event-title">{item.title}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {problem && <p className="soft calendar-problem">{problem}</p>}
    </section>
  )
}
