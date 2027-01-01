import { daysUntil } from './countdown'
import { events, type UpcomingEvent } from './events'

/** Events coming up, each with a days-until counter. */
export function LookingForward() {
  const upcoming = events
    .filter((event) => daysUntil(event.end) >= 0)
    .sort((a, b) => a.start.localeCompare(b.start))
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

/** "April 16 to 18, 2027", or "July 28 to August 8, 2027" when the range crosses a month. */
function formatDateRange(start: string, end: string): string {
  const [year, startMonth, startDay] = start.split('-').map(Number)
  const [, endMonth, endDay] = end.split('-').map(Number)
  const startText = `${monthName(year, startMonth)} ${startDay}`
  const endText = endMonth === startMonth ? `${endDay}` : `${monthName(year, endMonth)} ${endDay}`
  return `${startText} to ${endText}, ${year}`
}

/** "July" for month 7. */
function monthName(year: number, month: number): string {
  return new Date(Date.UTC(year, month - 1, 1)).toLocaleString('en-US', { month: 'long', timeZone: 'UTC' })
}
