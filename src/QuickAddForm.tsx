import { useState, type FormEvent } from 'react'

type Props = {
  placeholder: string
  /** Saves the typed text. Throw to show the error under the box. */
  onAdd: (title: string) => Promise<void>
}

/** A text box and Add button. Clears itself after a successful add. */
export function QuickAddForm({ placeholder, onAdd }: Props) {
  const [title, setTitle] = useState('')
  const [problem, setProblem] = useState('')
  const [saving, setSaving] = useState(false)

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (!title.trim()) return
    setSaving(true)
    try {
      await onAdd(title)
      setTitle('')
      setProblem('')
    } catch (error) {
      setProblem(error instanceof Error ? error.message : 'Something went wrong')
    }
    setSaving(false)
  }

  return (
    <form className="add-form" onSubmit={submit}>
      <input
        className="text-box"
        enterKeyHint="done"
        value={title}
        onChange={(event) => setTitle(event.target.value)}
        placeholder={placeholder}
        aria-label={placeholder}
        maxLength={200}
      />
      <button className="small-button" disabled={saving}>
        Add
      </button>
      {problem && <p className="error">{problem}</p>}
    </form>
  )
}
