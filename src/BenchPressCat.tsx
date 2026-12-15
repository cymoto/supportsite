import { useEffect, useState } from 'react'
import { CAT_HEIGHT, CAT_WIDTH, paintBenchCat } from './benchCat'

const REP_MS = 700

/** The pixel-art cat doing bench press reps, with the workout nudge under it. */
export function BenchPressCat() {
  const up = useRepeatingToggle(REP_MS)
  const pixels = paintBenchCat(up).pixels()

  return (
    <section className="workout">
      <svg
        className="pixel-cat"
        viewBox={`0 0 ${CAT_WIDTH} ${CAT_HEIGHT}`}
        shapeRendering="crispEdges"
        role="img"
        aria-label="Pixel-art black cat bench pressing a teal weight"
      >
        {pixels.map(({ x, y, color }) => (
          <rect key={`${x},${y}`} x={x} y={y} width={1} height={1} fill={color} />
        ))}
      </svg>
      <p className="workout-line">Why not work out?</p>
    </section>
  )
}

/** A true/false value that flips every `ms` milliseconds. */
function useRepeatingToggle(ms: number): boolean {
  const [on, setOn] = useState(false)
  useEffect(() => {
    const timer = setInterval(() => setOn((before) => !before), ms)
    return () => clearInterval(timer)
  }, [ms])
  return on
}
