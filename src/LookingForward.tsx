import { daysUntil } from './countdown'
import { events, type UpcomingEvent } from './events'

/** Events coming up, each with a days-until counter. */
export function LookingForward() {
  const upcoming = events.filter((event) => daysUntil(event.end) >= 0)
  if (upcoming.length === 0) return null

  return (
    <section className="block">
      <h2>Other things to look forward to</h2>
      <div className="grid">
        {upcoming.map((event) => (
          <EventCard key={event.name} event={event} />
        ))}
      </div>
    </section>
  )
}

function EventCard({ event }: { event: UpcomingEvent }) {
  return (
    <div className="card">
      <span className="card-name">{event.name}</span>
      <span className="countdown">{countdownText(daysUntil(event.start))}</span>
      <span className="card-desc">
        {formatDateRange(event.start, event.end)}, {event.where}
      </span>
    </div>
  )
}

/** "121 days to go", "1 day to go", or "It's on now!" once it has started. */
function countdownText(days: number): string {
  if (days <= 0) return "It's on now!"
  return `${days} ${days === 1 ? 'day' : 'days'} to go`
}

/** "April 16 to 18, 2027" for a range inside one month. */
function formatDateRange(start: string, end: string): string {
  const [year, month, startDay] = start.split('-').map(Number)
  const endDay = Number(end.split('-')[2])
  const monthName = new Date(Date.UTC(year, month - 1, 1)).toLocaleString('en-US', { month: 'long', timeZone: 'UTC' })
  return `${monthName} ${startDay} to ${endDay}, ${year}`
}
