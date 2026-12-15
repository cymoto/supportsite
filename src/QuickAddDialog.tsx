import { useEffect, useRef, useState, type FormEvent } from 'react'
import { savedWriteKey } from './writeKey'

type Props = {
  open: boolean
  /** Which list, for the heading and the box, like "Daily to do". */
  listName: string
  onAdd: (title: string, key: string) => Promise<void>
  onClose: () => void
}

/** A small pop-up card with one box: type, press Enter (or Add), and it goes on the list. Escape closes it. */
export function QuickAddDialog({ open, listName, onAdd, onClose }: Props) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const [title, setTitle] = useState('')
  const [saving, setSaving] = useState(false)
  const [problem, setProblem] = useState('')

  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return
    if (open && !dialog.open) {
      setTitle('')
      setProblem('')
      dialog.showModal()
    }
    if (!open && dialog.open) dialog.close()
  }, [open])

  async function save(event: FormEvent) {
    event.preventDefault()
    const key = savedWriteKey()
    if (!key) return setProblem('Turn on editing at the lists below to add things.')
    if (!title.trim()) return
    setSaving(true)
    try {
      await onAdd(title.trim(), key)
      onClose()
    } catch (error) {
      setProblem(error instanceof Error ? error.message : "Couldn't add it")
    } finally {
      setSaving(false)
    }
  }

  return (
    <dialog ref={dialogRef} className="card event-dialog quick-add-dialog" onClose={onClose} aria-label={`Add to ${listName}`}>
      <form className="event-form" onSubmit={save}>
        <h2>Add to {listName}</h2>
        <input
          className="text-box"
          enterKeyHint="done"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder={`Add to ${listName}`}
          aria-label={`Add to ${listName}`}
          maxLength={200}
          autoFocus
        />
        {problem && <p className="error">{problem}</p>}
        <div className="event-actions">
          <button type="button" className="small-button" onClick={onClose}>
            Cancel
          </button>
          <button className="small-button primary" disabled={saving}>
            {saving ? 'Adding...' : 'Add'}
          </button>
        </div>
      </form>
    </dialog>
  )
}
