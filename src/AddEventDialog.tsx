import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent, type ReactNode } from 'react'
import { announceCalendarChange } from './calendarChanges'
import { addCalendarEvent, type NewCalendarEvent } from './lists'
import { savedWriteKey } from './writeKey'

const TIME_ZONE = 'America/Los_Angeles'

/**
 * The "Add to calendar" pop-up card. Uses the browser's own <dialog>, which keeps keyboard focus
 * inside the card and closes on Escape.
 */
export function AddEventDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const startRef = useRef<HTMLInputElement>(null)
  const endRef = useRef<HTMLInputElement>(null)
  const locationRef = useRef<HTMLInputElement>(null)
  const [form, setForm] = useState<NewCalendarEvent>(blankEvent)
  const [endEdited, setEndEdited] = useState(false)
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState<{ kind: 'error' | 'done'; text: string } | null>(null)

  // Opening the card starts a fresh event for today.
  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return
    if (open && !dialog.open) {
      setForm(blankEvent())
      setEndEdited(false)
      setMessage(null)
      dialog.showModal()
    }
    if (!open && dialog.open) dialog.close()
  }, [open])

  function change(field: keyof NewCalendarEvent, value: string) {
    setForm((current) => {
      const next = { ...current, [field]: value }
      // Until the end time is typed by hand, it follows the start time, one hour later.
      if (field === 'start' && !endEdited) next.end = oneHourLater(value) ?? current.end
      return next
    })
    if (field === 'end') setEndEdited(true)
  }

  // Typing 8 digits in Date fills in the slashes and moves to Start. Phone number pads have no "/".
  function typeDate(typed: string) {
    const date = withSlashes(typed)
    change('date', date)
    if (date.length === 10) moveTo(startRef)
  }

  // Typing 4 digits in Start fills in the colon, sets End to one hour later, and moves to End
  // with its text selected, so typing 4 more digits there replaces it.
  function typeStart(typed: string) {
    const start = withColon(typed)
    setForm((current) => ({ ...current, start, end: oneHourLater(start) ?? current.end }))
    if (isWholeTime(start)) {
      setEndEdited(false)
      moveTo(endRef)
    }
  }

  // 4 digits in End moves on to Location.
  function typeEnd(typed: string) {
    const end = withColon(typed)
    change('end', end)
    if (isWholeTime(end)) moveTo(locationRef)
  }

  // Enter (or Next on a phone keyboard) moves to the next box instead of saving half an event.
  // Only the Add event button saves.
  function enterMovesOn(keyEvent: KeyboardEvent<HTMLFormElement>) {
    const box = keyEvent.target
    if (keyEvent.key !== 'Enter' || !(box instanceof HTMLInputElement)) return
    keyEvent.preventDefault()
    const boxes = Array.from(keyEvent.currentTarget.querySelectorAll<HTMLElement>('input, textarea'))
    boxes[boxes.indexOf(box) + 1]?.focus()
  }

  async function save(submitEvent: FormEvent) {
    submitEvent.preventDefault()
    const key = savedWriteKey()
    if (!key) return setMessage({ kind: 'error', text: 'Turn on editing at the lists below to add events.' })
    setSaving(true)
    try {
      await addCalendarEvent(form, key)
      announceCalendarChange()
      setMessage({ kind: 'done', text: `Added "${form.title}" to your calendar.` })
      window.setTimeout(onClose, 1200)
    } catch (error) {
      setMessage({ kind: 'error', text: error instanceof Error ? error.message : "Couldn't add the event" })
    } finally {
      setSaving(false)
    }
  }

  return (
    <dialog ref={dialogRef} className="card event-dialog" onClose={onClose} aria-labelledby="add-event-title">
      <form className="event-form" onSubmit={save} onKeyDown={enterMovesOn}>
        <h2 id="add-event-title">Add to calendar</h2>
        <Field label="Title">
          <input className="text-box" value={form.title} onChange={(e) => change('title', e.target.value)} maxLength={200} enterKeyHint="next" required autoFocus />
        </Field>
        <Field label="Date (MM/DD/YYYY)">
          <input className="text-box" value={form.date} onChange={(e) => typeDate(e.target.value)} onFocus={(e) => e.target.select()} inputMode="numeric" enterKeyHint="next" placeholder="MM/DD/YYYY" required />
        </Field>
        <div className="event-times">
          <Field label="Start (24-hour)">
            <input ref={startRef} className="text-box" value={form.start} onChange={(e) => typeStart(e.target.value)} onFocus={(e) => e.target.select()} inputMode="numeric" enterKeyHint="next" placeholder="HHMM" required />
          </Field>
          <Field label="End (24-hour)">
            <input ref={endRef} className="text-box" value={form.end} onChange={(e) => typeEnd(e.target.value)} onFocus={(e) => e.target.select()} inputMode="numeric" enterKeyHint="next" placeholder="HHMM" required />
          </Field>
        </div>
        <Field label="Location">
          <input ref={locationRef} className="text-box" value={form.location} onChange={(e) => change('location', e.target.value)} maxLength={300} enterKeyHint="next" />
        </Field>
        <Field label="Description">
          <textarea className="text-box event-description" value={form.description} onChange={(e) => change('description', e.target.value)} maxLength={5000} />
        </Field>
        {message && <p className={message.kind === 'error' ? 'error' : 'soft'}>{message.text}</p>}
        <div className="event-actions">
          <button type="button" className="small-button" onClick={onClose}>
            Cancel
          </button>
          <button className="small-button primary" disabled={saving}>
            {saving ? 'Adding...' : 'Add event'}
          </button>
        </div>
      </form>
    </dialog>
  )
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="event-field">
      <span className="soft">{label}</span>
      {children}
    </label>
  )
}

/** A new event: today in Los Angeles, starting at the next whole hour, for one hour. */
function blankEvent(): NewCalendarEvent {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-US', { timeZone: TIME_ZONE, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', hourCycle: 'h23' })
      .formatToParts(new Date())
      .map((part) => [part.type, part.value]),
  )
  const nextHour = Math.min(Number(parts.hour) + 1, 23)
  const start = `${String(nextHour).padStart(2, '0')}:00`
  return { title: '', date: `${parts.month}/${parts.day}/${parts.year}`, start, end: oneHourLater(start) ?? '23:59', location: '', description: '' }
}

/** Focuses a box once React has drawn the latest typing. Its onFocus selects the text, so typing replaces it. */
function moveTo(box: { current: HTMLInputElement | null }) {
  window.setTimeout(() => box.current?.focus(), 0)
}

/** Keeps only digits (8 at most) and puts the slashes in: "12152026" -> "12/15/2026", "121" -> "12/1". */
function withSlashes(typed: string): string {
  const digits = typed.replace(/\D/g, '').slice(0, 8)
  if (digits.length > 4) return `${digits.slice(0, 2)}/${digits.slice(2, 4)}/${digits.slice(4)}`
  if (digits.length > 2) return `${digits.slice(0, 2)}/${digits.slice(2)}`
  return digits
}

/** Keeps only digits (4 at most) and puts the colon in for you: "1430" -> "14:30", "143" -> "14:3". */
function withColon(typed: string): string {
  const digits = typed.replace(/\D/g, '').slice(0, 4)
  return digits.length > 2 ? `${digits.slice(0, 2)}:${digits.slice(2)}` : digits
}

/** True once a time has all 4 digits and is a real 24-hour time, like "09:05" or "23:59". */
function isWholeTime(time: string): boolean {
  return /^([01]\d|2[0-3]):[0-5]\d$/.test(time)
}

/** "14:30" -> "15:30". Stops at 23:59 so the event stays on the same day. Null if it isn't a time yet. */
function oneHourLater(time: string): string | null {
  const match = time.match(/^([01]?\d|2[0-3]):([0-5]\d)$/)
  if (!match) return null
  const hour = Number(match[1]) + 1
  return hour > 23 ? '23:59' : `${String(hour).padStart(2, '0')}:${match[2]}`
}
