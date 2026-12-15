import { useEffect, useState } from 'react'
import { pickSuggestion, type Suggestion } from './suggestion'
import type { Lists } from './lists'

/** The random "here's something to do" card at the top of the page. */
export function SuggestionCard({ lists }: { lists: Lists | null }) {
  const [suggestion, setSuggestion] = useState<Suggestion | null>(null)

  function pickAgain() {
    if (lists) setSuggestion(pickSuggestion(lists))
  }

  useEffect(() => {
    if (lists) setSuggestion(pickSuggestion(lists))
  }, [lists])

  return (
    <section className="suggestion">
      <p className="eyebrow">Something to do</p>
      {suggestion ? (
        <>
          <h1>{suggestion.activity}</h1>
          <p className="suggestion-title">{suggestion.title}</p>
        </>
      ) : (
        <h1>{lists ? 'Take it easy' : 'Picking something...'}</h1>
      )}
      <button className="small-button" onClick={pickAgain}>
        Pick again
      </button>
    </section>
  )
}
