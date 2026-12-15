import { useState } from 'react'
import { Home } from './Home'
import { Keypad } from './Keypad'
import { rememberUnlock, wasUnlocked } from './unlock'

/** Shows the keypad until the code is typed, then the page. */
export function App() {
  const [unlocked, setUnlocked] = useState(wasUnlocked)

  function unlock() {
    rememberUnlock()
    setUnlocked(true)
  }

  return unlocked ? <Home /> : <Keypad onUnlock={unlock} />
}
