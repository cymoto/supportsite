// The keypad code. This only hides the page from a casual visitor; it is not real security,
// because the code ships to the browser with the page.

export const UNLOCK_CODE = '3133767'

const STORAGE_KEY = 'sup-unlocked'

/** True if the code was already entered in this browser tab. */
export function wasUnlocked(): boolean {
  return sessionStorage.getItem(STORAGE_KEY) === 'yes'
}

/** Remembers the unlock for the rest of this browser tab's visit. */
export function rememberUnlock(): void {
  sessionStorage.setItem(STORAGE_KEY, 'yes')
}
