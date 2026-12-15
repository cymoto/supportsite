import { listSections, type Lists } from './lists'

export type Suggestion = {
  activity: string
  title: string
}

/** Picks a random entry from an array. */
function pickRandom<T>(things: T[]): T {
  return things[Math.floor(Math.random() * things.length)]
}

/** Picks a random activity (anime, TV show, movie or manga) and a random title from its list. */
export function pickSuggestion(lists: Lists): Suggestion | null {
  const options = listSections.flatMap((section) =>
    section.activity
      ? lists[section.key].map((item) => ({ activity: section.activity!, title: item.title }))
      : [],
  )
  const activities = [...new Set(options.map((option) => option.activity))]
  if (activities.length === 0) return null

  const activity = pickRandom(activities)
  return pickRandom(options.filter((option) => option.activity === activity))
}
