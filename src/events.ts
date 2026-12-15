// Things to look forward to. Add one entry per event.

export type UpcomingEvent = {
  name: string
  start: string // "YYYY-MM-DD"
  end: string // "YYYY-MM-DD"
  where: string
}

export const events: UpcomingEvent[] = [
  {
    name: 'OffKai Expo',
    start: '2027-04-16',
    end: '2027-04-18',
    where: 'San Jose McEnery Convention Center',
  },
]
