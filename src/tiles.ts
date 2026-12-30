import { type Palette, drawBars, surface } from './canvas'
import { song } from './data'
import { preciseClock } from './time'

interface Tile {
  root: HTMLElement
  canvas: HTMLCanvasElement
  first: number
  dots: Map<number, HTMLButtonElement>
}

export interface Tiles {
  draw: (color: Palette) => void
  highlight: (line: number) => void
}

function buildTile(text: string, play: (line: number) => void): Tile {
  const lines = song.lines.flatMap((line, i) => (line.text === text ? [i] : []))
  const [first] = lines
  const root = document.createElement('div')
  root.className = 'tile'
  const playFirst = (): void => {
    play(first)
  }
  const title = document.createElement('button')
  title.textContent = text
  title.addEventListener('click', playFirst)
  const canvas = document.createElement('canvas')
  canvas.addEventListener('click', playFirst)
  const times = document.createElement('div')
  times.className = 'times'
  const dots = new Map<number, HTMLButtonElement>()
  for (const line of lines) {
    const { start } = song.lines[line]
    const dot = document.createElement('button')
    dot.style.left = `${((start / song.length) * 100).toFixed(2)}%`
    dot.title = preciseClock(start)
    dot.ariaLabel = `Play ${text} at ${preciseClock(start)}`
    dot.addEventListener('click', () => {
      play(line)
    })
    dots.set(line, dot)
  }
  times.append(...dots.values())
  root.append(title, canvas, times)
  return { root, canvas, first, dots }
}

function drawTile({ canvas, first }: Tile, color: Palette): void {
  const { g, w, h } = surface(canvas)
  const { start, end } = song.lines[first]
  const x = (time: number): number => Math.max(0, Math.min(w, ((time - start) / (end - start)) * w))
  for (const cut of song.cuts) {
    if (cut.line !== first) continue
    drawBars(g, {
      peaks: song.peaks.retimed,
      from: cut.start,
      to: cut.end,
      x0: x(cut.start),
      x1: x(cut.end),
      middle: h / 2,
      height: h / 2,
      color: cut.clip === null ? color.dim : color.g,
      step: 3,
    })
  }
}

/** One tile per different line, with a dot for each time it plays. */
export function createTiles(parent: HTMLElement, play: (line: number) => void): Tiles {
  const tiles = [...new Set(song.lines.map((line) => line.text))].map((text) => buildTile(text, play))
  parent.append(...tiles.map((tile) => tile.root))
  return {
    draw: (color) => {
      for (const tile of tiles) drawTile(tile, color)
    },
    highlight: (line) => {
      for (const { root, dots } of tiles) {
        root.classList.toggle('on', dots.has(line))
        for (const [i, dot] of dots) dot.classList.toggle('at', i === line)
      }
    },
  }
}
