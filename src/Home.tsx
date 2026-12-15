import { useCallback, useEffect, useState } from 'react'
import { CalendarRow } from './CalendarRow'
import { TodoCardRows } from './TodoCardRows'
import { Headline } from './Headline'
import { WorkoutCat } from './WorkoutCat'
import { ListArea, ListButtons, WatchListButtons } from './ListSections'
import { LookingForward } from './LookingForward'
import { Reminders } from './Reminders'
import { ScrollTopButton } from './ScrollTopButton'
import { SuggestionCard } from './SuggestionCard'
import { loadLists, type Lists } from './lists'

/** The unlocked page, top to bottom. */
export function Home() {
  const { lists, loadError, reload } = useLists()

  return (
    <main className="page" id="top">
      <Headline />
      <SuggestionCard lists={lists} />
      <WatchListButtons />
      <CalendarRow />
      <TodoCardRows />
      <ListButtons />
      <WorkoutCat />
      <LookingForward />
      <Reminders />
      {loadError ? <p className="error">Couldn't load the lists: {loadError}</p> : <ListArea lists={lists} onChange={reload} />}
      <ScrollTopButton />
    </main>
  )
}

/** The lists from the database, plus a way to load them again after a change. */
function useLists() {
  const [lists, setLists] = useState<Lists | null>(null)
  const [loadError, setLoadError] = useState('')

  const reload = useCallback(() => {
    loadLists()
      .then((loaded) => {
        setLists(loaded)
        setLoadError('')
      })
      .catch((error: Error) => setLoadError(error.message))
  }, [])

  useEffect(reload, [reload])
  return { lists, loadError, reload }
}
