// Asks the Worker whether this browser is signed in. Signing in happens on Google's own page
// (see SignIn.tsx); the server gives the browser a session cookie when Google sends it back.

/** True if this browser already has a live session from an earlier sign-in. */
export async function isUnlocked(): Promise<boolean> {
  const response = await fetch('/api/session')
  const data = await response.json().catch(() => ({}))
  return data.unlocked === true
}
