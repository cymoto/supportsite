import { useState } from 'react'

/** The locked screen: the cat and a "Sign in with Google" button. Only the Google Cloud app's test users get in. */
export function SignIn() {
  const [problem] = useState(signInProblemFromAddress)

  return (
    <main className="lock">
      <img className="hero-cat" src="/moto-cat.svg" alt="Black cat sitting on a motorcycle" width={600} height={300} />
      {/* A plain link, not fetch: the browser itself has to go to Google and come back. */}
      <a className="small-button sign-in-button" href="/api/login">
        Sign in with Google
      </a>
      <p className="lock-message" aria-live="polite">
        {problem}
      </p>
    </main>
  )
}

/** After a failed sign-in the server sends you back with ?signin=...; reads it once, then tidies the address. */
function signInProblemFromAddress(): string {
  const params = new URLSearchParams(window.location.search)
  const result = params.get('signin')
  if (!result) return ''
  window.history.replaceState(null, '', window.location.pathname + window.location.hash)
  if (result === 'busy') return 'Too many sign-ins in progress. Try again in a few minutes.'
  return "That sign-in didn't work. Only accounts allowed on this site can get in."
}
