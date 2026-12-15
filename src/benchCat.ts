// Paints the bench-pressing cat, one frame at a time.
// The cat lies on its back on a bench and pushes a teal weight plate up and down.

import { PixelGrid } from './pixelGrid'

export const CAT_WIDTH = 40
export const CAT_HEIGHT = 26

const PLATE_X = 20
const PLATE_LOW_Y = 10 // the weight resting on the chest
const PLATE_HIGH_Y = 5 // arms pushed all the way up

/** One frame of the lift. `up` means the arms are pushed up. */
export function paintBenchCat(up: boolean): PixelGrid {
  const grid = new PixelGrid(CAT_WIDTH, CAT_HEIGHT)
  const plateY = up ? PLATE_HIGH_Y : PLATE_LOW_Y

  paintBench(grid)
  paintCatBody(grid)
  paintArms(grid, plateY)
  grid.outline('k', 'o')
  paintPlate(grid, plateY)
  paintFace(grid, up)
  return grid
}

function paintBench(grid: PixelGrid) {
  grid.rect(6, 20, 33, 21, 'b')
  grid.rect(8, 22, 9, 25, 'l')
  grid.rect(30, 22, 31, 25, 'l')
}

function paintCatBody(grid: PixelGrid) {
  grid.ellipse(17, 17, 9, 2.6, 'k') // body, lying on its back on the bench
  grid.ellipse(30, 15, 5, 4.2, 'k') // head, seen from the side with the face pointing up
  grid.points([[26, 10], [27, 10], [26, 11], [27, 11], [28, 11]], 'k') // muzzle, pointing up at the weight
  grid.points([[37, 10], [36, 11], [37, 11], [35, 12], [36, 12], [37, 12], [35, 13], [36, 13]], 'k') // ear, pointing back
  grid.points([[7, 16], [6, 16], [5, 17], [5, 18], [5, 19], [5, 20], [5, 21], [6, 22], [7, 22]], 'k') // tail
}

/** Two front legs reaching from the chest up to the weight. */
function paintArms(grid: PixelGrid, plateY: number) {
  grid.rect(PLATE_X - 1, plateY, PLATE_X - 1, 14, 'k')
  grid.rect(PLATE_X + 1, plateY, PLATE_X + 1, 14, 'k')
}

/** The weight plate seen from the side, with a dark hub where the bar goes through. */
function paintPlate(grid: PixelGrid, plateY: number) {
  grid.ellipse(PLATE_X, plateY, 3.5, 3.5, 't')
  grid.set(PLATE_X, plateY, 'h')
}

/** A happy closed eye, a pink nose, an inner ear and blush. Sweats a little at the top of the lift. */
function paintFace(grid: PixelGrid, up: boolean) {
  grid.points([[30, 15], [31, 14], [32, 14], [33, 15]], 'o') // closed eye, curved like a smile
  grid.set(26, 10, 'p') // nose
  grid.set(36, 12, 'p') // inner ear
  grid.points([[30, 17], [31, 17]], 'p') // blush
  if (up) grid.points([[33, 8], [33, 9], [32, 9]], 'd') // sweat drop
}
