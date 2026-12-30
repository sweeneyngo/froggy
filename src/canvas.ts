import { PEAK_MAX, PEAKS_PER_SECOND } from './data'

export interface Surface {
  g: CanvasRenderingContext2D
  w: number
  h: number
}

const COLORS = ['bg', 'ink', 'dim', 'line', 'bar', 'clip', 'wave', 'sep', 'g', 'off', 'on'] as const
export type Palette = Record<(typeof COLORS)[number], string>

export function readPalette(): Palette {
  const style = getComputedStyle(document.documentElement)
  const read = (name: string): string => style.getPropertyValue(`--${name}`).trim()
  return {
    bg: read('bg'),
    ink: read('ink'),
    dim: read('dim'),
    line: read('line'),
    bar: read('bar'),
    clip: read('clip'),
    wave: read('wave'),
    sep: read('sep'),
    g: read('g'),
    off: read('off'),
    on: read('on'),
  }
}

/** Clears the canvas and matches its resolution to its size on screen. */
export function surface(canvas: HTMLCanvasElement): Surface {
  const { width, height } = canvas.getBoundingClientRect()
  const ratio = window.devicePixelRatio
  const w = Math.round(width * ratio)
  const h = Math.round(height * ratio)
  if (canvas.width !== w || canvas.height !== h) {
    canvas.width = w
    canvas.height = h
  }
  const g = canvas.getContext('2d')
  if (!g) throw new Error('Canvas is not available')
  g.setTransform(ratio, 0, 0, ratio, 0, 0)
  g.clearRect(0, 0, width, height)
  return { g, w: width, h: height }
}

export interface Bars {
  peaks: readonly number[]
  /** Seconds in `peaks` to show. */
  from: number
  to: number
  /** Where to draw them. */
  x0: number
  x1: number
  middle: number
  height: number
  color: string
  step: number
}

function loudest(peaks: readonly number[], from: number, to: number): number {
  const first = Math.max(0, Math.floor(from * PEAKS_PER_SECOND))
  const last = Math.min(peaks.length, Math.max(first + 1, Math.floor(to * PEAKS_PER_SECOND)))
  let peak = 0
  for (let i = first; i < last; i += 1) peak = Math.max(peak, peaks[i])
  return peak / PEAK_MAX
}

export function drawBars(g: CanvasRenderingContext2D, bars: Bars): void {
  const { peaks, from, to, x0, x1, middle, height, step } = bars
  const timeAt = (x: number): number => from + ((x - x0) / (x1 - x0)) * (to - from)
  g.fillStyle = bars.color
  g.beginPath()
  for (let x = x0; x < x1 - 1; x += step) {
    const half = Math.max(1.5, loudest(peaks, timeAt(x), timeAt(x + step)) * height)
    g.roundRect(x, middle - half, Math.min(step - 2, x1 - x), half * 2, 1.5)
  }
  g.fill()
}

export function clipped(g: CanvasRenderingContext2D, box: [number, number, number, number], draw: () => void): void {
  g.save()
  g.beginPath()
  g.rect(...box)
  g.clip()
  draw()
  g.restore()
}
