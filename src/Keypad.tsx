import { useEffect, useState } from 'react'
import { UNLOCK_CODE } from './unlock'

const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'clear', '0', 'back']

/** The locked screen: the cat and a number pad. Calls onUnlock as soon as the code is typed. */
export function Keypad({ onUnlock }: { onUnlock: () => void }) {
  const [entered, setEntered] = useState('')
  const [misses, setMisses] = useState(0)

  function pressDigit(digit: string) {
    const next = entered + digit
    if (next === UNLOCK_CODE) return onUnlock()
    if (next.length >= UNLOCK_CODE.length) {
      setMisses(misses + 1)
      return setEntered('')
    }
    setEntered(next)
  }

  function pressKey(key: string) {
    if (key === 'clear') setEntered('')
    else if (key === 'back') setEntered(entered.slice(0, -1))
    else pressDigit(key)
  }

  useTypedKeys(pressKey)

  return (
    <main className="lock">
      <img className="hero-cat" src="/moto-cat.svg" alt="Black cat sitting on a motorcycle" width={600} height={300} />
      <CodeDots key={misses} count={entered.length} shake={misses > 0} />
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
    <div className={shake ? 'dots shake' : 'dots'} aria-live="polite">
      {Array.from(UNLOCK_CODE, (_, index) => (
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
