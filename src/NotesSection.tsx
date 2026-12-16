import { useEffect, useRef, useState } from 'react'
import { loadNotes, notesSectionId, saveNotes } from './lists'

/** How long after you stop typing the notes save themselves. */
const AUTOSAVE_DELAY_MS = 1000

type SaveState = 'saved' | 'unsaved' | 'saving' | 'failed'

/** A free-form notes box. It saves itself a second after you stop typing. */
export function NotesSection() {
  const [text, setText] = useState<string | null>(null)
  const [loadError, setLoadError] = useState('')
  const saveState = useAutosave(text)

  useEffect(() => {
    loadNotes()
      .then(setText)
      .catch((error: Error) => setLoadError(error.message))
  }, [])

  return (
    <section className="list-section" id={notesSectionId}>
      <h2>Notes</h2>
      {loadError && <p className="error">Couldn't load the notes: {loadError}</p>}
      {text === null && !loadError && <p className="soft">Loading...</p>}
      {text !== null && (
        <>
          <textarea
            className="text-box notes-box"
            value={text}
            onChange={(event) => setText(event.target.value)}
            placeholder="Write anything here."
            aria-label="Notes"
            maxLength={50_000}
          />
          <p className="soft notes-status">{saveStateText(saveState)}</p>
        </>
      )}
    </section>
  )
}

/**
 * Saves the text a moment after it stops changing. Skips the first value (the one just loaded),
 * so opening the page doesn't save anything.
 */
function useAutosave(text: string | null): SaveState {
  const [state, setState] = useState<SaveState>('saved')
  const loadedText = useRef<string | null>(null)

  useEffect(() => {
    if (text === null) return
    if (loadedText.current === null) {
      loadedText.current = text
      return
    }
    setState('unsaved')
    const timer = setTimeout(() => {
      setState('saving')
      saveNotes(text)
        .then(() => setState('saved'))
        .catch(() => setState('failed'))
    }, AUTOSAVE_DELAY_MS)
    return () => clearTimeout(timer)
  }, [text])

  return state
}

function saveStateText(state: SaveState): string {
  if (state === 'unsaved') return 'Typing...'
  if (state === 'saving') return 'Saving...'
  if (state === 'failed') return "Couldn't save. Keep typing to try again."
  return 'Saved'
}
