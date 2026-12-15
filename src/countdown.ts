// Day counting in the user's own time zone, so the count changes at midnight in LA.

const TIME_ZONE = 'America/Los_Angeles'

/** Today's date in LA as "YYYY-MM-DD". */
export function todayInLA(now = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: TIME_ZONE }).format(now)
}

/** Whole days from one "YYYY-MM-DD" date to another. */
function daysBetween(from: string, to: string): number {
  const msPerDay = 24 * 60 * 60 * 1000
  return Math.round((Date.parse(to) - Date.parse(from)) / msPerDay)
}

/** Days from today (in LA) until a "YYYY-MM-DD" date. Negative once it has passed. */
export function daysUntil(date: string, now = new Date()): number {
  return daysBetween(todayInLA(now), date)
}
