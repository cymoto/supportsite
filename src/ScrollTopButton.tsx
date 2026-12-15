import { useEffect, useState } from 'react'

/** A round button in the bottom right corner that scrolls back to the top. Shows once you've scrolled down. */
export function ScrollTopButton() {
  const [shown, setShown] = useState(false)

  useEffect(() => {
    const update = () => setShown(window.scrollY > 400)
    update()
    window.addEventListener('scroll', update, { passive: true })
    return () => window.removeEventListener('scroll', update)
  }, [])

  return (
    <button
      className={shown ? 'scroll-top shown' : 'scroll-top'}
      onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
      aria-label="Back to top"
      tabIndex={shown ? 0 : -1}
    >
      ↑
    </button>
  )
}
