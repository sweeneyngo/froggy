import { type Palette, type Surface, clipped, drawBars, surface } from './canvas'
import { type Source, hitOf, lineStart, peaksOf, rangeOf, song } from './data'
import { BAR, BEAT, GRID_START, SIXTEENTH, isOnBeat, missInWords } from './time'

export interface View {
  source: Source
  /** Where things are drawn: 0 is the mix, 1 the original, in between while switching. */
  blend: number
  /** Selected cut. */
  selected: number
  /** Playhead, left edge and width of the timeline, in seconds. */
  position: number
  left: number
  span: number
  playing: boolean
}

const FONT = 'Allo, system-ui, sans-serif'
const LABEL_TOP = 18
const CUTS_TOP = 42
const HITS_BOTTOM = 22

interface Frame extends Surface {
  view: View
  color: Palette
  x: (time: number) => number
  hitsY: number
}

function drawBarBands({ g, w, h, view, color, x, hitsY }: Frame): void {
  const first = Math.max(0, Math.floor((view.left - GRID_START) / BAR))
  for (let bar = first; GRID_START + bar * BAR < view.left + view.span; bar += 1) {
    const start = GRID_START + bar * BAR
    if (bar % 2 === 0) {
      g.fillStyle = color.bar
      g.fillRect(x(start), 0, (BAR / view.span) * w, h)
    }
    if (view.playing && view.position >= start && view.position < start + BAR) {
      const beat = Math.floor((view.position - start) / BEAT)
      g.fillStyle = color.line
      g.fillRect(x(start + beat * BEAT), hitsY - 9, (BEAT / view.span) * w, 18)
    }
  }
}

/** Labels start at the left edge of their line's first cut, and stay in view while the line does. */
function drawLines({ g, view, color, x }: Frame): void {
  g.font = `600 13px ${FONT}`
  const starts = song.lines.map((_, i) => lineStart(i, view.blend))
  song.lines.forEach((line, i) => {
    const start = starts[i]
    const end = i + 1 < starts.length ? starts[i + 1] : song.length
    if (end < view.left || start > view.left + view.span) return
    const left = Math.max(0, x(start))
    clipped(g, [left, LABEL_TOP, x(end) - left - 8, CUTS_TOP - LABEL_TOP], () => {
      g.fillStyle = view.position >= start && view.position < end ? color.ink : color.dim
      g.fillText(line.text, left, CUTS_TOP - 8)
    })
  })
}

function cutColors(color: Palette, selected: boolean, fromGame: boolean): [string, string] {
  if (selected) return [color.g, color.on]
  return fromGame ? [color.clip, color.wave] : [color.sep, color.dim]
}

function drawCuts({ g, w, h, view, color, x }: Frame): void {
  const height = h - CUTS_TOP - 50
  song.cuts.forEach((cut, i) => {
    const [from, to] = rangeOf(cut, view.blend)
    if (x(to) < 0 || x(from) > w) return
    const [fill, wave] = cutColors(color, i === view.selected, cut.clip !== null)
    g.fillStyle = fill
    g.beginPath()
    g.roundRect(x(from), CUTS_TOP, Math.max(3, x(to) - x(from) - 2), height, 6)
    g.fill()
    drawBars(g, {
      peaks: peaksOf(view.source),
      from,
      to,
      x0: x(from) + 5,
      x1: x(to) - 6,
      middle: CUTS_TOP + height / 2,
      height: height / 2 - 9,
      color: wave,
      step: 3,
    })
  })
}

function drawBeat({ g, h, color }: Frame, left: number, bar: number | null): void {
  g.globalAlpha = bar === null ? 0.35 : 0.8
  if (bar === null) g.fillRect(left - 0.5, CUTS_TOP - 4, 1, h)
  else {
    // Leave a gap so the line doesn't run through the labels.
    g.fillRect(left - 1, 0, 2, LABEL_TOP - 3)
    g.fillRect(left - 1, CUTS_TOP - 4, 2, h)
  }
  g.globalAlpha = 1
  if (bar === null) return
  g.font = `800 12px ${FONT}`
  g.fillStyle = color.ink
  g.fillText(String(bar), left + 5, 12)
}

function drawGrid(frame: Frame): void {
  const { g, w, view, color, x, hitsY } = frame
  const roomy = (SIXTEENTH / view.span) * w >= 9
  const first = Math.max(0, Math.ceil((view.left - GRID_START) / SIXTEENTH))
  for (let step = first; GRID_START + step * SIXTEENTH < view.left + view.span; step += 1) {
    const left = x(GRID_START + step * SIXTEENTH)
    g.fillStyle = color.dim
    if (step % 4 === 0) {
      drawBeat(frame, left, step % 16 === 0 ? step / 16 + 1 : null)
    } else if (roomy) {
      g.globalAlpha = 0.3
      g.fillRect(left - 0.5, hitsY - 7, 1, 14)
      g.globalAlpha = 1
    }
  }
}

/** A dot per syllable, tied to the 16th it belongs to. */
function drawHits({ g, w, view, color, x, hitsY }: Frame): void {
  g.lineWidth = 2
  for (const hit of song.hits) {
    const { time, error } = hitOf(hit, view.blend)
    const dot = x(time)
    if (dot < -20 || dot > w + 20) continue
    g.strokeStyle = g.fillStyle = isOnBeat(error) ? color.g : color.off
    g.beginPath()
    g.moveTo(x(time - error / 1000), hitsY)
    g.lineTo(dot, hitsY)
    g.stroke()
    g.beginPath()
    g.arc(dot, hitsY, 3.5, 0, Math.PI * 2)
    g.fill()
  }
}

export function drawTimeline(canvas: HTMLCanvasElement, view: View, color: Palette): void {
  const area = surface(canvas)
  const x = (time: number): number => ((time - view.left) / view.span) * area.w
  const frame: Frame = { ...area, view, color, x, hitsY: area.h - HITS_BOTTOM }
  drawBarBands(frame)
  drawLines(frame)
  drawCuts(frame)
  drawGrid(frame)
  drawHits(frame)
  area.g.fillStyle = color.ink
  area.g.fillRect(x(view.position) - 0.75, 0, 1.5, area.h)
}

/** How far off the syllable under the pointer is, or nothing when there is none. */
export function missAt(canvas: HTMLCanvasElement, view: View, event: MouseEvent): string {
  if (event.offsetY < canvas.clientHeight - 50) return ''
  const time = view.left + (event.offsetX / canvas.clientWidth) * view.span
  const hit = song.hits.map((h) => hitOf(h, view.source)).find((h) => Math.abs(h.time - time) < view.span * 0.01)
  return hit ? missInWords(hit.error) : ''
}
