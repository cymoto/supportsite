import { useState, type FormEvent } from 'react'
import { addItem, type ListKey } from './lists'

type Props = {
  list: ListKey
  label: string
  writeKey: string
  onAdded: () => void
}

/** A text box and Add button for one list. */
export function AddItemForm({ list, label, writeKey, onAdded }: Props) {
  const [title, setTitle] = useState('')
  const [problem, setProblem] = useState('')
  const [saving, setSaving] = useState(false)

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (!title.trim()) return
    setSaving(true)
    try {
      await addItem(list, title, writeKey)
      setTitle('')
      setProblem('')
      onAdded()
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
        placeholder={`Add to ${label}`}
        aria-label={`Add to ${label}`}
        maxLength={200}
      />
      <button className="small-button" disabled={saving}>
        Add
      </button>
      {problem && <p className="error">{problem}</p>}
    </form>
  )
}
