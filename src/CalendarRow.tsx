import { useEffect, useState } from 'react'
import { AddEventDialog } from './AddEventDialog'
import { onCalendarChange } from './calendarChanges'
import {
  disconnectCalendar,
  loadCalendarStatus,
  loadTodaysEvents,
  startCalendarSignIn,
  tomorrowSectionId,
  type CalendarEvent,
} from './lists'
import { savedWriteKey } from './writeKey'

type View =
  | { kind: 'loading' }
  | { kind: 'hidden' } // Google isn't set up on the Worker yet
  | { kind: 'disconnected' }
  | { kind: 'events'; events: CalendarEvent[]; canAdd: boolean }
  | { kind: 'error'; message: string }

/** Today's Google Calendar events as a sideways-scrolling row of cards, or a Connect button. */
export function CalendarRow() {
  const [view, setView] = useState<View>({ kind: 'loading' })
  const [problem, setProblem] = useState(signInResultFromAddress)
  const [addingEvent, setAddingEvent] = useState(false)

  async function load() {
    try {
      const status = await loadCalendarStatus()
      if (!status.configured) return setView({ kind: 'hidden' })
      if (!status.connected) return setView({ kind: 'disconnected' })
      const today = await loadTodaysEvents()
      setView(today.connected ? { kind: 'events', events: today.events, canAdd: status.canAdd } : { kind: 'disconnected' })
    } catch (error) {
      setView({ kind: 'error', message: error instanceof Error ? error.message : 'Something went wrong' })
    }
  }

  useEffect(() => {
    load()
    return onCalendarChange(load)
  }, [])

  async function connect() {
    const key = savedWriteKey()
    if (!key) return setProblem('Turn on editing at the lists below to connect your calendar.')
    try {
      window.location.href = await startCalendarSignIn(key)
    } catch (error) {
      setProblem(error instanceof Error ? error.message : "Couldn't start the Google sign-in")
    }
  }

  async function disconnect() {
    const key = savedWriteKey()
    if (!key) return setProblem('Turn on editing at the lists below to disconnect.')
    if (!window.confirm('Disconnect Google Calendar from this site?')) return
    await disconnectCalendar(key).catch(() => undefined)
    load()
  }

  if (view.kind === 'loading' || view.kind === 'hidden') return null

  return (
    <section className="calendar">
      <div className="calendar-head">
        <p className="eyebrow">Today on your calendar</p>
        {view.kind === 'events' && (
          <>
            <button className="link-button" onClick={disconnect}>
              Disconnect
            </button>
            <button className="plus-button" onClick={() => setAddingEvent(true)} aria-label="Add to calendar">
              +
            </button>
          </>
        )}
      </div>
      <AddEventDialog open={addingEvent} onClose={() => setAddingEvent(false)} />
      {view.kind === 'disconnected' && (
        <button className="small-button" onClick={connect}>
          Connect Google Calendar
        </button>
      )}
      {view.kind === 'error' && <p className="error">Couldn't load your calendar: {view.message}</p>}
      {view.kind === 'events' && <EventCards events={view.events} />}
      {view.kind === 'events' && !view.canAdd && (
        <p className="soft calendar-problem">
          To add events from here, reconnect once so Google can allow it.{' '}
          <button className="link-button" onClick={connect}>
            Reconnect
          </button>
        </p>
      )}
      {problem && <p className="soft calendar-problem">{problem}</p>}
      {view.kind === 'events' && (
        <a className="small-button tomorrow-link" href={`#${tomorrowSectionId}`}>
          Tomorrow
        </a>
      )}
    </section>
  )
}

/** A sideways-scrolling row of event cards, or a line saying the day is clear. */
export function EventCards({ events, emptyText = 'Nothing on your calendar today.' }: { events: CalendarEvent[]; emptyText?: string }) {
  if (events.length === 0) return <p className="soft">{emptyText}</p>
  return (
    <ul className="event-row">
      {events.map((event, index) => (
        <li key={`${event.start}-${index}`} className="card event-card">
          <span className="event-time">{eventTime(event)}</span>
          <span className="event-title">{event.title}</span>
          {event.location && <span className="soft event-place">{event.location}</span>}
        </li>
      ))}
    </ul>
  )
}

const clock = new Intl.DateTimeFormat('en-US', { timeZone: 'America/Los_Angeles', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })

/** "All day", or "09:00 – 10:30" in Los Angeles time, 24-hour clock. */
function eventTime(event: CalendarEvent): string {
  if (event.allDay) return 'All day'
  return `${clock.format(new Date(event.start))} – ${clock.format(new Date(event.end))}`
}

/** After Google sends you back, the address says how the sign-in went. Reads it once, then tidies the address. */
function signInResultFromAddress(): string {
  const params = new URLSearchParams(window.location.search)
  const result = params.get('calendar')
  if (!result) return ''
  window.history.replaceState(null, '', window.location.pathname + window.location.hash)
  return result === 'error' ? "Google sign-in didn't finish. Try Connect again." : ''
}
