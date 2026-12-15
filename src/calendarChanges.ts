// The "Add to calendar" card and the calendar row are far apart on the page.
// After adding an event, the card announces it so the row loads today's events again.

const EVENT_NAME = 'calendar-changed'

export function announceCalendarChange(): void {
  window.dispatchEvent(new Event(EVENT_NAME))
}

/** Calls `reload` whenever the calendar changed. Returns a cleanup function. */
export function onCalendarChange(reload: () => void): () => void {
  window.addEventListener(EVENT_NAME, reload)
  return () => window.removeEventListener(EVENT_NAME, reload)
}
