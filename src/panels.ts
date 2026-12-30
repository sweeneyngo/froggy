import { type Palette, clipped, drawBars, surface } from './canvas'
import { type Cut, hitOf, peaksOf, song } from './data'
import type { View } from './timeline'
import { gridPosition, onBeatPercent, preciseClock, signedMs } from './time'

/** The whole song, with the visible stretch shaded. */
export function drawOverview(canvas: HTMLCanvasElement, view: View, color: Palette): void {
  const { g, w, h } = surface(canvas)
  const x = (time: number): number => (time / song.length) * w
  const base = {
    peaks: peaksOf(view.source),
    from: 0,
    to: song.length,
    x0: 0,
    x1: w,
    middle: h / 2,
    height: h / 2 - 3,
    step: 3,
  }
  g.fillStyle = color.line
  g.fillRect(x(view.left), 0, x(view.span), h)
  drawBars(g, { ...base, color: color.dim })
  clipped(g, [0, 0, x(view.position), h], () => {
    drawBars(g, { ...base, color: color.g })
  })
  g.fillStyle = color.ink
  g.fillRect(x(view.position), 0, 1.5, h)
}

/** What a cut is taken from: a game recording, or that moment of the video. */
export function recordingOf(cut: Cut): { peaks: number[]; length: number; from: number; to: number } {
  if (cut.clip !== null) {
    const { peaks, length } = song.clips[cut.clip]
    return { peaks, length, from: cut.clipStart, to: cut.clipEnd }
  }
  const length = cut.originalEnd - cut.originalStart
  const first = Math.floor(cut.originalStart * 100)
  return { peaks: song.peaks.original.slice(first), length, from: 0, to: length }
}

export function drawRecording(canvas: HTMLCanvasElement, cut: Cut, color: Palette, playhead: number | null): void {
  const { g, w, h } = surface(canvas)
  const { peaks, length, from, to } = recordingOf(cut)
  const base = { peaks, from: 0, to: length, x0: 0, x1: w, middle: h / 2, height: h / 2 - 4, step: 6 }
  drawBars(g, { ...base, color: color.line })
  clipped(g, [(from / length) * w, 0, ((to - from) / length) * w, h], () => {
    drawBars(g, { ...base, color: cut.clip === null ? color.dim : color.g })
  })
  if (playhead === null) return
  g.fillStyle = color.ink
  g.fillRect((playhead / length) * w, 0, 3, h)
}

/** How far syllables land from the grid, in 8 ms steps. Returns the share on the beat. */
export function drawSpread(canvas: HTMLCanvasElement, view: View, color: Palette): number {
  const { g, w, h } = surface(canvas)
  const errors = song.hits.map((hit) => hitOf(hit, view.blend).error)
  const bins = Array.from({ length: 19 }, () => 0)
  for (const error of errors) bins[Math.max(0, Math.min(18, Math.round(error / 8) + 9))] += 1
  const most = Math.max(...bins)
  bins.forEach((count, i) => {
    if (count === 0) return
    const height = Math.max(2, (count / most) * (h - 2))
    g.fillStyle = Math.abs(i - 9) <= 2 ? color.g : color.off
    g.fillRect((i * w) / bins.length + 1, h - height, w / bins.length - 2, height)
  })
  g.fillStyle = color.line
  g.fillRect(0, h - 1, w, 1)
  return onBeatPercent(errors)
}

export interface Move {
  ms: number
  speed: number
}

export const moveOf = (cut: Cut): Move => ({
  ms: (cut.start - cut.originalStart) * 1000,
  speed: (cut.originalEnd - cut.originalStart) / (cut.end - cut.start),
})

export function moveInWords(cut: Cut): string {
  const { ms, speed } = moveOf(cut)
  const distance = Math.abs(Math.round(ms))
  const moved = distance === 0 ? 'Not moved' : `${distance} ms ${ms > 0 ? 'later' : 'earlier'}`
  const factor = speed.toFixed(2)
  return factor === '1.00' ? `${moved}, same speed` : `${moved}, ${factor}x speed`
}

function part(root: HTMLElement, name: string): HTMLElement | SVGElement {
  const found = root.querySelector<HTMLElement | SVGElement>(`.${name}`)
  if (!found) throw new Error(`.${name} is missing`)
  return found
}

/** The move and stretch as a small picture: hollow dot = original place, bars = length before and after. */
export function showMove(root: HTMLElement, cut: Cut): void {
  const { ms, speed } = moveOf(cut)
  const from = -Math.max(-150, Math.min(150, ms)) * 0.56
  part(root, 'was').style.transform = `translateX(${from}px)`
  part(root, 'path').style.transform = `scaleX(${from / 84})`
  part(root, 'before').style.transform = `scaleX(${Math.min(1, speed)})`
  part(root, 'after').style.transform = `scaleX(${Math.min(1, 1 / speed)})`
  const values = [gridPosition(cut.start), signedMs(ms), preciseClock(cut.start), `${speed.toFixed(2)}x`]
  part(root, 'numbers').innerHTML = values.map((value) => `<b>${value}</b>`).join('')
}
