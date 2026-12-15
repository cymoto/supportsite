// A tiny pixel canvas: a grid of color letters that shapes are painted into.
// Each letter stands for one color in PALETTE; '.' is an empty (see-through) pixel.

export const PALETTE: Record<string, string> = {
  k: '#141414', // cat fur
  o: '#F2EBDD', // cream outline and face, like the moto cat
  t: '#2BB3A8', // teal weight plate
  h: '#0b1315', // plate hub
  b: '#3b4b4d', // bench pad
  l: '#26302f', // bench legs
  p: '#f472b6', // blush
  d: '#a5f3fc', // sweat drop
}

export class PixelGrid {
  readonly width: number
  readonly height: number
  private cells: string[][]

  constructor(width: number, height: number) {
    this.width = width
    this.height = height
    this.cells = Array.from({ length: height }, () => Array(width).fill('.'))
  }

  /** Paints one pixel, ignoring anything off the grid. */
  set(x: number, y: number, color: string): void {
    if (x >= 0 && x < this.width && y >= 0 && y < this.height) this.cells[y][x] = color
  }

  get(x: number, y: number): string {
    return this.cells[y]?.[x] ?? '.'
  }

  /** Paints a list of [x, y] points. */
  points(points: [number, number][], color: string): void {
    points.forEach(([x, y]) => this.set(x, y, color))
  }

  /** Paints a filled rectangle from (x1, y1) to (x2, y2), both corners included. */
  rect(x1: number, y1: number, x2: number, y2: number, color: string): void {
    for (let y = y1; y <= y2; y++) for (let x = x1; x <= x2; x++) this.set(x, y, color)
  }

  /** Paints a filled ellipse centered on (cx, cy). */
  ellipse(cx: number, cy: number, rx: number, ry: number, color: string): void {
    for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++)
      for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++)
        if (((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1) this.set(x, y, color)
  }

  /** Draws an outline color on every pixel that touches `inside` but isn't `inside` itself. */
  outline(inside: string, color: string): void {
    const edges: [number, number][] = []
    for (let y = 0; y < this.height; y++)
      for (let x = 0; x < this.width; x++)
        if (this.get(x, y) !== inside && this.touches(x, y, inside)) edges.push([x, y])
    this.points(edges, color)
  }

  private touches(x: number, y: number, color: string): boolean {
    return [this.get(x - 1, y), this.get(x + 1, y), this.get(x, y - 1), this.get(x, y + 1)].includes(color)
  }

  /** Every painted pixel, ready to draw. */
  pixels(): { x: number; y: number; color: string }[] {
    return this.cells.flatMap((row, y) =>
      row.flatMap((letter, x) => (letter === '.' ? [] : [{ x, y, color: PALETTE[letter] }])),
    )
  }
}
