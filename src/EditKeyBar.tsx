import { useState, type FormEvent } from 'react'
import { checkWriteKey } from './lists'
import { forgetWriteKey, saveWriteKey } from './writeKey'

type Props = {
  writeKey: string
  onKeyChange: (key: string) => void
}

/** Asks once for the editing key, then shows that editing is on. */
export function EditKeyBar({ writeKey, onKeyChange }: Props) {
  if (writeKey) return <EditingOn onForget={() => forget(onKeyChange)} />
  return <KeyForm onAccepted={onKeyChange} />
}

function forget(onKeyChange: (key: string) => void) {
  forgetWriteKey()
  onKeyChange('')
}

function EditingOn({ onForget }: { onForget: () => void }) {
  return (
    <p className="soft edit-bar">
      Editing is on in this browser.{' '}
      <button className="link-button" onClick={onForget}>
        Turn off
      </button>
    </p>
  )
}

/** The one-time form: checks the key with the database, then saves it in this browser. */
function KeyForm({ onAccepted }: { onAccepted: (key: string) => void }) {
  const [typed, setTyped] = useState('')
  const [problem, setProblem] = useState('')

  async function submit(event: FormEvent) {
    event.preventDefault()
    const refusal = await checkWriteKey(typed)
    if (refusal) return setProblem(refusal)
    saveWriteKey(typed)
    onAccepted(typed)
  }

  return (
    <form className="add-form edit-bar" onSubmit={submit}>
      <input
        className="text-box"
        enterKeyHint="done"
        type="password"
        value={typed}
        onChange={(event) => setTyped(event.target.value)}
        placeholder="Editing key, to add and remove"
        aria-label="Editing key"
        autoComplete="current-password"
      />
      <button className="small-button">Turn on editing</button>
      {problem && <p className="error">{problem}</p>}
    </form>
  )
}
