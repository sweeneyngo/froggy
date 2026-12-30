import './style.css'
import { readPalette } from './canvas'
import { type Source, cutAt, lineAt, rangeOf, song } from './data'
import { drawOverview, drawRecording, drawSpread, moveInWords, showMove } from './panels'
import { Glide, pulse, swapText } from './motion'
import { type PlayRequest, Player } from './player'
import { createTiles } from './tiles'
import { type View, drawTimeline, missAt } from './timeline'
import { beatPhase, clock, litBeat } from './time'
import { enableTooltips, setTip } from './tooltip'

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
  voiceOnly: button('voice-only'),
  metronome: button('metronome'),
}
const lights = [...document.querySelectorAll('#lights i')]
const sources = [...document.querySelectorAll<HTMLButtonElement>('[data-source]')]

const opening = song.lines[0].start - 0.3
const view: View = {
  source: 'mix',
  blend: 0,
  selected: Math.max(0, song.cuts.findIndex((cut) => cut.clip !== null)),
  position: opening,
  left: opening,
  span: window.innerWidth < 700 ? 2.4 : 4.8,
  playing: false,
}
let color = readPalette()
let shownLine = -1
let numbers = false
let voiceOnly = false
let zoomed = view.span

// What eases on screen: zoom, jumps along the timeline, and mix <-> original.
const reach = new Glide(view.span, 300)
const drift = new Glide(0, 380)
const blend = new Glide(0, 650)
let shownBlend = -1
let frame = 0

/** Moves the playhead and lets the timeline slide after it. */
function jumpTo(time: number): void {
  const target = time - view.span * 0.3
  view.position = time
  drift.go(0, Math.max(-view.span, Math.min(view.span, view.left - target)))
}

function run(): void {
  if (frame === 0) frame = requestAnimationFrame(tick)
}

const player = new Player((mode, at) => {
  if (mode === 'song') jumpTo(at >= song.length - 0.1 ? 0 : at)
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
  swapText(ui.title, song.lines[line].text)
  tiles.highlight(line)
}

function showSpread(): void {
  shownBlend = view.blend
  const share = `${drawSpread(ui.spread, view, color)}%`
  ui.share.textContent = share
  ui.spread.ariaLabel = `${share} of syllables land within 20 ms of a 16th note`
}

function draw(): void {
  view.playing = player.mode === 'song'
  view.span = reach.value
  view.left = view.position - view.span * 0.3 + drift.value
  view.blend = blend.value
  if (view.blend !== shownBlend) showSpread()
  drawOverview(ui.overview, view, color)
  drawTimeline(ui.timeline, view, color)
  const cut = song.cuts[view.selected]
  const offset = cut.clip === null ? cut.originalStart : 0
  drawRecording(ui.recording, cut, color, player.mode === 'clip' ? player.time - offset : null)
  showLine()
  const lit = view.playing ? litBeat(view.position) : -1
  lights.forEach((light, i) => light.classList.toggle('on', i === lit))
  ui.play.style.setProperty('--pulse', String(view.playing ? pulse(beatPhase(view.position)) : 0))
  ui.clock.textContent = clock(view.position)
}

function showCut(): void {
  const cut = song.cuts[view.selected]
  const summary = moveInWords(cut)
  showMove(ui.move, cut)
  setTip(ui.move, summary)
  ui.move.ariaLabel = `${summary}. Show numbers.`
  ui.move.ariaPressed = String(numbers)
  ui.whole.disabled = cut.clip === null
}

/** Redraws everything that only changes on interaction. */
function refresh(): void {
  const playing = player.mode === 'song'
  ui.play.classList.toggle('playing', playing)
  ui.play.ariaLabel = playing ? 'Pause' : 'Play'
  for (const source of sources) source.ariaPressed = String(source.dataset['source'] === view.source)
  showCut()
  draw()
  run()
}

function tick(): void {
  frame = 0
  const more = player.mode !== 'idle' || reach.moving || drift.moving || blend.moving
  if (player.mode === 'song') {
    view.position = player.time
    const cut = cutAt(view.position, view.source)
    if (cut !== -1 && cut !== view.selected) {
      view.selected = cut
      showCut()
    }
  }
  draw()
  if (more) run()
}

async function start(request: PlayRequest): Promise<void> {
  ui.play.ariaBusy = 'true'
  try {
    if (await player.play(request)) run()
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

const songFile = (): string => {
  if (!voiceOnly) return view.source
  return view.source === 'mix' ? 'voice' : 'separated'
}

function playSong(from: number, to = song.length): void {
  const first = Math.max(0, from)
  jumpTo(first)
  void start({ file: songFile(), from: first, length: to - first, mode: 'song' })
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
  jumpTo(rangeOf(song.cuts[view.selected], view.source)[0])
  playCut()
  refresh()
}

function seek(time: number): void {
  const target = Math.max(0, time)
  if (player.mode === 'song') playSong(target)
  else {
    jumpTo(target)
    run()
  }
}

function togglePlay(): void {
  if (player.mode === 'song') {
    view.position = player.time
    player.stop()
    refresh()
  } else playSong(view.position)
}

function zoom(factor: number): void {
  zoomed = Math.max(1.5, Math.min(24, zoomed * factor))
  reach.go(zoomed)
  run()
}

/** Applies a change to what is heard, carrying on from the same spot if the song is playing. */
function switchSong(change: () => void): void {
  const resume = player.mode === 'song'
  if (resume) view.position = player.time
  change()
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
  ui.timeline.addEventListener('pointermove', (event) => {
    setTip(ui.timeline, missAt(ui.timeline, view, event))
  })
  ui.voiceOnly.addEventListener('click', () => {
    switchSong(() => {
      voiceOnly = !voiceOnly
      ui.voiceOnly.ariaPressed = String(voiceOnly)
    })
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
  const names: Source[] = ['mix', 'original']
  for (const name of names) {
    const target = sources.find((source) => source.dataset['source'] === name)
    target?.addEventListener('click', () => {
      switchSong(() => {
        view.source = name
        blend.go(name === 'original' ? 1 : 0)
      })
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
  shownBlend = -1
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
enableTooltips()
redraw()
void document.fonts.ready.then(redraw)
void player.load('mix').catch(() => null)
