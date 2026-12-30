import './style.css'
import { readPalette } from './canvas'
import { type Source, cutAt, lineAt, rangeOf, song } from './data'
import { drawOverview, drawRecording, drawSpread, moveNumbers, moveOf, movePicture } from './panels'
import { type PlayRequest, Player } from './player'
import { createTiles } from './tiles'
import { type View, drawTimeline, errorAt } from './timeline'
import { clock, gridPosition, litBeat, signedMs } from './time'

function element<T extends HTMLElement>(id: string, type: new () => T): T {
  const found = document.getElementById(id)
  if (!(found instanceof type)) throw new Error(`#${id} is missing`)
  return found
}
const button = (id: string): HTMLButtonElement => element(id, HTMLButtonElement)
const canvas = (id: string): HTMLCanvasElement => element(id, HTMLCanvasElement)

const ui = {
  play: button('play'),
  title: element('title', HTMLElement),
  clock: element('clock', HTMLElement),
  overview: canvas('overview'),
  timeline: canvas('timeline'),
  spread: canvas('spread'),
  share: element('share', HTMLElement),
  recording: canvas('recording'),
  move: button('move'),
  whole: button('whole'),
  metronome: button('metronome'),
}
const lights = [...document.querySelectorAll('#lights i')]
const sources = [...document.querySelectorAll<HTMLButtonElement>('[data-source]')]

const opening = song.lines[0].start - 0.3
const view: View = {
  source: 'mix',
  selected: Math.max(0, song.cuts.findIndex((cut) => cut.clip !== null)),
  position: opening,
  left: opening,
  span: window.innerWidth < 700 ? 2.4 : 4.8,
  playing: false,
}
let color = readPalette()
let shownLine = -1
let numbers = false

const follow = (): void => {
  view.left = view.position - view.span * 0.3
}

const player = new Player((mode, at) => {
  if (mode === 'song') view.position = at >= song.length - 0.1 ? 0 : at
  refresh()
})
const tiles = createTiles(element('tiles', HTMLElement), (line) => {
  const [from, to] = rangeOf(song.lines[line], view.source)
  playSong(from - 0.05, to + 0.1)
})

function showLine(): void {
  const line = player.mode === 'clip' ? song.cuts[view.selected].line : lineAt(view.position, view.source)
  if (line === shownLine) return
  shownLine = line
  ui.title.textContent = song.lines[line].text
  tiles.highlight(line)
}

function draw(): void {
  view.playing = player.mode === 'song'
  drawOverview(ui.overview, view, color)
  drawTimeline(ui.timeline, view, color)
  const cut = song.cuts[view.selected]
  const offset = cut.clip === null ? cut.originalStart : 0
  drawRecording(ui.recording, cut, color, player.mode === 'clip' ? player.time - offset : null)
  showLine()
  const lit = view.playing ? litBeat(view.position) : -1
  lights.forEach((light, i) => light.classList.toggle('on', i === lit))
  ui.clock.textContent = clock(view.position)
  ui.clock.title = `bar.beat.16th ${gridPosition(view.position)}`
}

function showCut(): void {
  const cut = song.cuts[view.selected]
  const { ms, speed } = moveOf(cut)
  const summary = `${signedMs(ms)}, ${speed.toFixed(2)}x speed`
  ui.move.innerHTML = numbers ? moveNumbers(cut) : movePicture(cut)
  ui.move.title = summary
  ui.move.ariaLabel = `Moved ${summary}. Show numbers.`
  ui.move.ariaPressed = String(numbers)
  ui.whole.disabled = cut.clip === null
}

/** Redraws everything that only changes on interaction. */
function refresh(): void {
  const playing = player.mode === 'song'
  ui.play.classList.toggle('playing', playing)
  ui.play.ariaLabel = playing ? 'Pause' : 'Play'
  for (const source of sources) source.ariaPressed = String(source.dataset['source'] === view.source)
  const share = `${drawSpread(ui.spread, view, color)}%`
  ui.share.textContent = share
  ui.share.title = ui.spread.ariaLabel = `${share} of syllables land within 20 ms of a 16th note`
  showCut()
  draw()
}

function tick(): void {
  if (player.mode === 'idle') return
  if (player.mode === 'song') {
    view.position = player.time
    follow()
    const cut = cutAt(view.position, view.source)
    if (cut !== -1 && cut !== view.selected) {
      view.selected = cut
      showCut()
    }
  }
  draw()
  requestAnimationFrame(tick)
}

async function start(request: PlayRequest): Promise<void> {
  ui.play.ariaBusy = 'true'
  try {
    if (await player.play(request)) tick()
  } catch (error) {
    console.error(error)
    ui.title.textContent = "That audio didn't load. Try again."
    shownLine = -1
    return
  } finally {
    ui.play.ariaBusy = 'false'
  }
  refresh()
}

function playSong(from: number, to = song.length): void {
  const first = Math.max(0, from)
  void start({ file: view.source, from: first, length: to - first, mode: 'song' })
}

function playCut(): void {
  const cut = song.cuts[view.selected]
  void start(
    cut.clip === null
      ? { file: 'separated', from: cut.originalStart, length: cut.originalEnd - cut.originalStart, mode: 'clip' }
      : { file: cut.clip, from: cut.clipStart, length: cut.clipEnd - cut.clipStart, mode: 'clip' },
  )
}

function selectCut(index: number): void {
  view.selected = (index + song.cuts.length) % song.cuts.length
  ;[view.position] = rangeOf(song.cuts[view.selected], view.source)
  follow()
  playCut()
  refresh()
}

function seek(time: number): void {
  view.position = Math.max(0, time)
  follow()
  if (player.mode === 'song') playSong(view.position)
  else draw()
}

function togglePlay(): void {
  if (player.mode === 'song') {
    view.position = player.time
    player.stop()
    refresh()
  } else playSong(view.position)
}

function zoom(factor: number): void {
  view.span = Math.max(1.5, Math.min(24, view.span * factor))
  follow()
  draw()
}

function setSource(source: Source): void {
  const resume = player.mode === 'song'
  if (resume) view.position = player.time
  view.source = source
  if (resume) playSong(view.position)
  refresh()
}

function timeAt(target: HTMLCanvasElement, event: MouseEvent, from: number, span: number): number {
  return from + (event.offsetX / target.clientWidth) * span
}

function bindTransport(): void {
  ui.play.addEventListener('click', togglePlay)
  ui.overview.addEventListener('click', (event) => {
    seek(timeAt(ui.overview, event, 0, song.length))
  })
  ui.timeline.addEventListener('click', (event) => {
    const time = timeAt(ui.timeline, event, view.left, view.span)
    const cut = cutAt(time, view.source)
    if (cut === -1) seek(time)
    else selectCut(cut)
  })
  ui.timeline.addEventListener('mousemove', (event) => {
    const error = errorAt(ui.timeline, view, event)
    ui.timeline.title = error === null ? '' : `${signedMs(error)} from the beat`
  })
  ui.metronome.addEventListener('click', () => {
    player.metronome = !player.metronome
    ui.metronome.ariaPressed = String(player.metronome)
    if (player.mode === 'song') playSong(player.time)
  })
  button('zoom-in').addEventListener('click', () => {
    zoom(1 / 1.5)
  })
  button('zoom-out').addEventListener('click', () => {
    zoom(1.5)
  })
  const names: Source[] = ['mix', 'voice', 'original']
  for (const name of names) {
    const target = sources.find((source) => source.dataset['source'] === name)
    target?.addEventListener('click', () => {
      setSource(name)
    })
  }
}

function bindCut(): void {
  button('play-cut').addEventListener('click', playCut)
  button('previous').addEventListener('click', () => {
    selectCut(view.selected - 1)
  })
  button('next').addEventListener('click', () => {
    selectCut(view.selected + 1)
  })
  ui.whole.addEventListener('click', () => {
    const { clip } = song.cuts[view.selected]
    if (clip !== null) void start({ file: clip, from: 0, length: song.clips[clip].length, mode: 'clip' })
  })
  button('in-song').addEventListener('click', () => {
    const [from, to] = rangeOf(song.cuts[view.selected], view.source)
    playSong(from - 1, to + 1)
  })
  ui.move.addEventListener('click', () => {
    numbers = !numbers
    showCut()
  })
}

function redraw(): void {
  color = readPalette()
  refresh()
  tiles.draw(color)
}

document.addEventListener('keydown', (event) => {
  if (event.code !== 'Space' || event.target instanceof HTMLButtonElement) return
  event.preventDefault()
  togglePlay()
})
window.addEventListener('resize', redraw)
window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', redraw)
bindTransport()
bindCut()
follow()
redraw()
void document.fonts.ready.then(redraw)
void player.load('mix').catch(() => null)
