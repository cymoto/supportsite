// The "Don't forget, you can always..." list.
// Each one can get a pixel-art picture later: put the image in public/ and set `art`.

export type Reminder = {
  text: string
  art?: string // path to an image in public/, e.g. "/ride.png"
}

export const reminders: Reminder[] = [
  { text: 'Go for a ride' },
  { text: 'Cook a nice meal' },
  { text: 'Go for a swim' },
  { text: 'Work on music' },
  { text: 'Or work on one of your games!' },
]
