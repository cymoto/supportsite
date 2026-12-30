/** Where the workout cat sends you when you click it. */
const FITNESS_SITE_URL = 'https://fitness.cycat.dev'

/** The cat sitting next to some dumbbells, with the workout nudge under it. Both link to the fitness site. */
export function WorkoutCat() {
  return (
    <section className="workout">
      <a className="workout-link" href={FITNESS_SITE_URL}>
        <img className="workout-cat" src="/workout-cat.svg" alt="Black cat sitting next to dumbbells" width={340} height={190} />
        <p className="workout-line">Why not work out?</p>
      </a>
    </section>
  )
}
