import { useState } from 'react'
import { AddItemForm } from './AddItemForm'
import { QuickAddDialog } from './QuickAddDialog'
import { NotesSection } from './NotesSection'
import { RecurringSection } from './RecurringSection'
import { TodoSection } from './TodoSection'
import { TomorrowSection } from './TomorrowSection'
import { addItem, listSections, matching, notesSectionId, removeItem, sectionId, shoppingSectionId, type ListItem, type ListSection, type Lists } from './lists'

/** The sections with no other way to reach them from the top, in page order. To do and the calendar have their own links. */
const todoButtons = [
  { id: shoppingSectionId, label: 'Shopping list' },
  { id: notesSectionId, label: 'Notes' },
]

/**
 * Navigation, right under Something to do: Shopping list and Notes, then one button per
 * watch/read list (Anime, TV, Movies, Manga, Books), each with a + on its right quarter that adds
 * straight to that list. The to-do rows link to their own sections.
 */
export function Navigation({ onListChange }: { onListChange: () => void }) {
  return (
    <nav aria-label="Navigation" className="navigation">
      <p className="eyebrow">Navigation</p>
      <div className="list-buttons">
        {todoButtons.map((button) => (
          <a key={button.id} className="card button-card" href={`#${button.id}`}>
            {button.label}
          </a>
        ))}
      </div>
      <div className="list-buttons">
        {listSections.map((section) => (
          <ListButton key={section.key} section={section} onAdded={onListChange} />
        ))}
      </div>
    </nav>
  )
}

/**
 * One list button, split in two: the left three quarters jumps to the list,
 * the right quarter is a + that opens a pop-up to add a title straight to it.
 */
function ListButton({ section, onAdded }: { section: ListSection; onAdded: () => void }) {
  const [adding, setAdding] = useState(false)

  async function add(title: string) {
    await addItem(section.key, title)
    onAdded()
  }

  return (
    <div className="split-button">
      <a className="card button-card" href={`#${sectionId(section.key)}`}>
        {section.label}
      </a>
      <button
        type="button"
        className="card button-card split-plus"
        onClick={() => setAdding(true)}
        aria-label={`Add to ${section.label}`}
      >
        +
      </button>
      <QuickAddDialog open={adding} listName={section.label} onAdd={add} onClose={() => setAdding(false)} />
    </div>
  )
}

/** The bottom of the page: shopping, notes, tomorrow, a live search, and every list. */
export function ListArea({ lists, onChange }: { lists: Lists | null; onChange: () => void }) {
  const [search, setSearch] = useState('')

  if (!lists) return <p className="soft block">Loading the lists...</p>

  return (
    <div className="list-area">
      <TodoSection list="shopping" />
      <NotesSection />
      <TomorrowSection />
      <h2 className="lists-heading">Lists</h2>
      <input
        className="text-box search-box"
        type="search"
        enterKeyHint="search"
        placeholder="Search all lists"
        value={search}
        onChange={(event) => setSearch(event.target.value)}
        aria-label="Search all lists"
      />
      {listSections.map((section) => (
        <ListSectionView
          key={section.key}
          section={section}
          items={matching(lists[section.key], search)}
          search={search}
          onChange={onChange}
        />
      ))}
      <TodoSection />
      <RecurringSection period="daily" />
      <RecurringSection period="weekly" />
    </div>
  )
}

type SectionProps = {
  section: ListSection
  items: ListItem[]
  search: string
  onChange: () => void
}

function ListSectionView({ section, items, search, onChange }: SectionProps) {
  return (
    <section className="list-section" id={sectionId(section.key)}>
      <h2>{section.label}</h2>
      <AddItemForm list={section.key} label={section.label} onAdded={onChange} />
      {items.length > 0 ? (
        <ul className="list">
          {items.map((item) => (
            <ListRow key={item.id} item={item} onRemoved={onChange} />
          ))}
        </ul>
      ) : (
        <p className="soft">{search ? `Nothing matches "${search}".` : 'Nothing here yet.'}</p>
      )}
      <a className="back-to-top" href="#top">
        Back to top
      </a>
    </section>
  )
}

/** One title, with a Remove button. */
function ListRow({ item, onRemoved }: { item: ListItem; onRemoved: () => void }) {
  const [removing, setRemoving] = useState(false)

  async function remove() {
    setRemoving(true)
    try {
      await removeItem(item.id)
      onRemoved()
    } catch (error) {
      alertProblem(error)
      setRemoving(false)
    }
  }

  return (
    <li className="list-row">
      <span>{item.title}</span>
      <button className="small-button" onClick={remove} disabled={removing} aria-label={`Remove ${item.title}`}>
        {removing ? 'Removing' : 'Remove'}
      </button>
    </li>
  )
}

function alertProblem(error: unknown) {
  window.alert(error instanceof Error ? error.message : 'Something went wrong')
}
