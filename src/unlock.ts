// Talks to the Worker about the keypad. The real code lives only on the server
// (Worker secret KEYPAD_CODE), so it never ships to the browser.

/** How many digits the keypad takes before it checks the code. */
export const CODE_LENGTH = 7

/** What the server said about a typed code. */
export type UnlockAnswer =
  | { outcome: 'unlocked' }
  | { outcome: 'wrong'; message: string }
  | { outcome: 'blocked'; message: string }

/** True if this browser already has a live session from an earlier unlock. */
export async function isUnlocked(): Promise<boolean> {
  const response = await fetch('/api/session')
  const data = await response.json().catch(() => ({}))
  return data.unlocked === true
}

/** Sends the typed code. The server sets a session cookie when it's right. */
export async function tryCode(code: string): Promise<UnlockAnswer> {
  const response = await fetch('/api/unlock', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ code }),
  })
  const data = await response.json().catch(() => ({}))
  if (response.ok) return { outcome: 'unlocked' }
  if (response.status === 401) return { outcome: 'wrong', message: wrongMessage(data.triesLeft) }
  return { outcome: 'blocked', message: data.error ?? "Couldn't check the code. Try again." }
}

function wrongMessage(triesLeft: unknown): string {
  if (typeof triesLeft !== 'number') return 'Wrong code'
  return `Wrong code. ${triesLeft} ${triesLeft === 1 ? 'try' : 'tries'} left before a lockout.`
}
