import { reminders, type Reminder } from './reminders'

/** The "Don't forget, you can always..." list. */
export function Reminders() {
  return (
    <section className="block">
      <h2>Don't forget, you can always...</h2>
      <div className="grid">
        {reminders.map((reminder) => (
          <ReminderCard key={reminder.text} reminder={reminder} />
        ))}
      </div>
    </section>
  )
}

function ReminderCard({ reminder }: { reminder: Reminder }) {
  return (
    <div className="card reminder">
      {reminder.art && <img className="reminder-art" src={reminder.art} alt="" />}
      <span className="card-name">{reminder.text}</span>
    </div>
  )
}
