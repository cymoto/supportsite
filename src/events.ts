// Things to look forward to. Add one entry per event; the page sorts them by start date.

export type UpcomingEvent = {
  name: string
  start: string // "YYYY-MM-DD"
  end: string // "YYYY-MM-DD"
  where: string
}

export const events: UpcomingEvent[] = [
  {
    name: 'Riverside County Fair & National Date Festival',
    start: '2027-02-11',
    end: '2027-02-28',
    where: 'Riverside County Fairgrounds, Indio',
  },
  {
    name: 'OffKai Expo',
    start: '2027-04-16',
    end: '2027-04-18',
    where: 'San Jose McEnery Convention Center',
  },
  {
    name: 'LA County Fair',
    start: '2027-05-06',
    end: '2027-05-31',
    where: 'Fairplex, Pomona',
  },
  {
    name: 'San Bernardino County Fair',
    start: '2027-05-29',
    end: '2027-06-06',
    where: 'San Bernardino County Fairgrounds, Victorville',
  },
  {
    name: 'Santa Barbara County Fair',
    start: '2027-07-08',
    end: '2027-07-11',
    where: 'Santa Maria Fairpark, Santa Maria',
  },
  {
    name: 'OC Fair',
    start: '2027-07-17',
    end: '2027-08-16',
    where: 'OC Fair & Event Center, Costa Mesa',
  },
  {
    name: 'Ventura County Fair',
    start: '2027-07-28',
    end: '2027-08-08',
    where: 'Ventura County Fairgrounds, Ventura',
  },
  {
    name: 'CatCon',
    start: '2027-08-28',
    end: '2027-08-29',
    where: 'Pasadena Convention Center',
  },
]
