import { useEffect, useRef, useState, type KeyboardEvent } from 'react'
import { loadHeadline, saveHeadline } from './lists'
import { savedWriteKey } from './writeKey'

const PLACEHOLDER = 'Tap here to write yourself something kind'

/**
 * Your own positive note at the top of the page. It reads like a heading, not a box.
 * Click it to edit (with editing on), Enter or clicking away saves, Escape cancels.
 */
export function Headline() {
  const [text, setText] = useState('')
  const [draft, setDraft] = useState<string | null>(null)
  const [problem, setProblem] = useState('')

  useEffect(() => {
    loadHeadline()
      .then(setText)
      .catch(() => setText(''))
  }, [])

  function startEditing() {
    if (!savedWriteKey()) return setProblem('Turn on editing at the lists below to change this.')
    setProblem('')
    setDraft(text)
  }

  async function save() {
    if (draft === null) return
    const typed = draft
    setDraft(null)
    if (typed.trim() === text) return
    try {
      setText(await saveHeadline(typed, savedWriteKey()))
    } catch (error) {
      setProblem(error instanceof Error ? error.message : "Couldn't save")
    }
  }

  if (draft !== null) return <HeadlineInput value={draft} onChange={setDraft} onSave={save} onCancel={() => setDraft(null)} />

  return (
    <div className="headline-wrap">
      <button className={text ? 'headline' : 'headline empty'} onClick={startEditing}>
        {text || PLACEHOLDER}
      </button>
      {problem && <p className="soft headline-problem">{problem}</p>}
    </div>
  )
}

type InputProps = {
  value: string
  onChange: (value: string) => void
  onSave: () => void
  onCancel: () => void
}

/** The same text, now typeable, styled to look just like the heading. */
function HeadlineInput({ value, onChange, onSave, onCancel }: InputProps) {
  const input = useRef<HTMLInputElement>(null)
  const cancelled = useRef(false)

  useEffect(() => input.current?.select(), [])

  function onKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === 'Enter') input.current?.blur()
    if (event.key === 'Escape') {
      cancelled.current = true
      onCancel()
    }
  }

  return (
    <div className="headline-wrap">
      <input
        ref={input}
        className="headline headline-input"
        enterKeyHint="done"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        onKeyDown={onKeyDown}
        onBlur={() => !cancelled.current && onSave()}
        placeholder={PLACEHOLDER}
        aria-label="Your note at the top"
        maxLength={300}
      />
    </div>
  )
}
