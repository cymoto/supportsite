import { useState } from 'react'
import { AddItemForm } from './AddItemForm'
import { EditKeyBar } from './EditKeyBar'
import { NotesSection } from './NotesSection'
import { RecurringSection } from './RecurringSection'
import { TodoSection } from './TodoSection'
import { TomorrowSection } from './TomorrowSection'
import { listSections, matching, notesSectionId, removeItem, recurringSectionId, sectionId, shoppingSectionId, type ListItem, type ListSection, type Lists } from './lists'
import { savedWriteKey } from './writeKey'

/** The sections with no other way to reach them from the top, in page order. To do and the calendar have their own links. */
const todoButtons = [
  { id: recurringSectionId('daily'), label: 'Daily to do' },
  { id: recurringSectionId('weekly'), label: 'Weekly to do' },
  { id: shoppingSectionId, label: 'Shopping list' },
  { id: notesSectionId, label: 'Notes' },
]

/** One button per watch/read list (Anime, Movies, Manga, Books) that jumps down to it. Sits under Something to do. */
export function WatchListButtons() {
  return (
    <nav aria-label="Watch and read lists" className="list-buttons">
      {listSections.map((section) => (
        <a key={section.key} className="card button-card" href={`#${sectionId(section.key)}`}>
          {section.label}
        </a>
      ))}
    </nav>
  )
}

/** Navigation: a button for Daily, Weekly, Shopping and Notes. */
export function ListButtons() {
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
    </nav>
  )
}

/** The bottom of the page: the editing key, a live search, and every list. */
export function ListArea({ lists, onChange }: { lists: Lists | null; onChange: () => void }) {
  const [search, setSearch] = useState('')
  const [writeKey, setWriteKey] = useState(savedWriteKey)

  if (!lists) return <p className="soft block">Loading the lists...</p>

  return (
    <div className="list-area">
      <EditKeyBar writeKey={writeKey} onKeyChange={setWriteKey} />
      <input
        className="text-box search-box"
        type="search"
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
          writeKey={writeKey}
          onChange={onChange}
        />
      ))}
      <TodoSection writeKey={writeKey} />
      <RecurringSection period="daily" writeKey={writeKey} />
      <RecurringSection period="weekly" writeKey={writeKey} />
      <TodoSection writeKey={writeKey} list="shopping" />
      <TomorrowSection />
      <NotesSection writeKey={writeKey} />
    </div>
  )
}

type SectionProps = {
  section: ListSection
  items: ListItem[]
  search: string
  writeKey: string
  onChange: () => void
}

function ListSectionView({ section, items, search, writeKey, onChange }: SectionProps) {
  return (
    <section className="list-section" id={sectionId(section.key)}>
      <h2>{section.label}</h2>
      {writeKey && <AddItemForm list={section.key} label={section.label} writeKey={writeKey} onAdded={onChange} />}
      {items.length > 0 ? (
        <ul className="list">
          {items.map((item) => (
            <ListRow key={item.id} item={item} writeKey={writeKey} onRemoved={onChange} />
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

/** One title, with a Remove button when editing is on. */
function ListRow({ item, writeKey, onRemoved }: { item: ListItem; writeKey: string; onRemoved: () => void }) {
  const [removing, setRemoving] = useState(false)

  async function remove() {
    setRemoving(true)
    try {
      await removeItem(item.id, writeKey)
      onRemoved()
    } catch (error) {
      alertProblem(error)
      setRemoving(false)
    }
  }

  return (
    <li className="list-row">
      <span>{item.title}</span>
      {writeKey && (
        <button className="small-button" onClick={remove} disabled={removing} aria-label={`Remove ${item.title}`}>
          {removing ? 'Removing' : 'Remove'}
        </button>
      )}
    </li>
  )
}

function alertProblem(error: unknown) {
  window.alert(error instanceof Error ? error.message : 'Something went wrong')
}
