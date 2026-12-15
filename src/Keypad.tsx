import { useEffect, useState } from 'react'
import { CODE_LENGTH, tryCode } from './unlock'

const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'clear', '0', 'back']

/** The locked screen: the cat and a number pad. Checks the code with the server once every digit is typed. */
export function Keypad({ onUnlock }: { onUnlock: () => void }) {
  const [entered, setEntered] = useState('')
  const [misses, setMisses] = useState(0)
  const [message, setMessage] = useState('')
  const [checking, setChecking] = useState(false)

  async function check(code: string) {
    setChecking(true)
    const answer = await tryCode(code).catch(() => ({ outcome: 'blocked' as const, message: "Couldn't reach the site. Try again." }))
    setChecking(false)
    if (answer.outcome === 'unlocked') return onUnlock()
    setMisses(misses + 1)
    setMessage(answer.message)
    setEntered('')
  }

  function pressDigit(digit: string) {
    const next = entered + digit
    setEntered(next)
    if (next.length === CODE_LENGTH) check(next)
  }

  function pressKey(key: string) {
    if (checking) return
    if (key === 'clear') setEntered('')
    else if (key === 'back') setEntered(entered.slice(0, -1))
    else pressDigit(key)
  }

  useTypedKeys(pressKey)

  return (
    <main className="lock">
      <img className="hero-cat" src="/moto-cat.svg" alt="Black cat sitting on a motorcycle" width={600} height={300} />
      <CodeDots key={misses} count={entered.length} shake={misses > 0} />
      <p className="lock-message" aria-live="polite">
        {message}
      </p>
      <div className="keypad">
        {KEYS.map((key) => (
          <button key={key} className={`key key-${key}`} onClick={() => pressKey(key)} aria-label={keyLabel(key)}>
            {keyText(key)}
          </button>
        ))}
      </div>
    </main>
  )
}

/** One dot per digit of the code, filled for each digit typed so far. Shakes after a wrong code. */
function CodeDots({ count, shake }: { count: number; shake: boolean }) {
  return (
    <div className={shake ? 'dots shake' : 'dots'}>
      {Array.from({ length: CODE_LENGTH }, (_, index) => (
        <span key={index} className={index < count ? 'dot filled' : 'dot'} />
      ))}
    </div>
  )
}

/** Lets the keyboard work too: digits, Backspace and Escape. */
function useTypedKeys(pressKey: (key: string) => void) {
  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (/^[0-9]$/.test(event.key)) pressKey(event.key)
      else if (event.key === 'Backspace') pressKey('back')
      else if (event.key === 'Escape') pressKey('clear')
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [pressKey])
}

function keyText(key: string): string {
  if (key === 'clear') return 'C'
  if (key === 'back') return '⌫'
  return key
}

function keyLabel(key: string): string {
  if (key === 'clear') return 'Clear'
  if (key === 'back') return 'Delete last digit'
  return key
}
