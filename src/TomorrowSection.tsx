import { useEffect, useState } from 'react'
import { EventCards } from './CalendarRow'
import { onCalendarChange } from './calendarChanges'
import { loadCalendarStatus, loadTomorrowsEvents, tomorrowSectionId, type CalendarEvent } from './lists'

type View =
  | { kind: 'loading' }
  | { kind: 'hidden' } // Google isn't set up on the Worker yet
  | { kind: 'disconnected' }
  | { kind: 'events'; events: CalendarEvent[] }
  | { kind: 'error'; message: string }

/** Tomorrow's Google Calendar events (Los Angeles day), in the same cards as today's. */
export function TomorrowSection() {
  const [view, setView] = useState<View>({ kind: 'loading' })

  async function load() {
    try {
      const status = await loadCalendarStatus()
      if (!status.configured) return setView({ kind: 'hidden' })
      if (!status.connected) return setView({ kind: 'disconnected' })
      const tomorrow = await loadTomorrowsEvents()
      setView(tomorrow.connected ? { kind: 'events', events: tomorrow.events } : { kind: 'disconnected' })
    } catch (error) {
      setView({ kind: 'error', message: error instanceof Error ? error.message : 'Something went wrong' })
    }
  }

  useEffect(() => {
    load()
    return onCalendarChange(load)
  }, [])

  if (view.kind === 'hidden') return null

  return (
    <section className="list-section" id={tomorrowSectionId}>
      <h2>Tomorrow on your calendar</h2>
      {view.kind === 'loading' && <p className="soft">Loading...</p>}
      {view.kind === 'disconnected' && <p className="soft">Connect Google Calendar at the top of the page to see tomorrow here.</p>}
      {view.kind === 'error' && <p className="error">Couldn't load tomorrow's calendar: {view.message}</p>}
      {view.kind === 'events' && <EventCards events={view.events} emptyText="Nothing on your calendar tomorrow." />}
      <a className="back-to-top" href="#top">
        Back to top
      </a>
    </section>
  )
}
