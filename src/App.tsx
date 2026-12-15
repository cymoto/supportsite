import { useEffect, useState } from 'react'
import { Home } from './Home'
import { SignIn } from './SignIn'
import { isUnlocked } from './unlock'

type Gate = 'checking' | 'locked' | 'unlocked'

/** Asks the server whether this browser is signed in, then shows the sign-in screen or the page. */
export function App() {
  const [gate, setGate] = useState<Gate>('checking')

  useEffect(() => {
    isUnlocked()
      .then((unlocked) => setGate(unlocked ? 'unlocked' : 'locked'))
      .catch(() => setGate('locked'))
  }, [])

  if (gate === 'checking') return null
  if (gate === 'locked') return <SignIn />
  return <Home />
}
