// The Daily to do list shows in two places: the card row near the top and the section at the bottom.
// When one changes it, it announces the change so the other loads the list again.

const EVENT_NAME = 'daily-todos-changed'

export function announceDailyChange(): void {
  window.dispatchEvent(new Event(EVENT_NAME))
}

/** Calls `reload` whenever the other place changes the Daily to do list. Returns a cleanup function. */
export function onDailyChange(reload: () => void): () => void {
  window.addEventListener(EVENT_NAME, reload)
  return () => window.removeEventListener(EVENT_NAME, reload)
}
