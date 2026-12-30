import raw from './data/song.json'

export type Source = 'mix' | 'original'

export interface Line {
  text: string
  start: number
  end: number
  originalStart: number
  originalEnd: number
}

/** One piece of a game recording (or of the video, when `clip` is null) placed in the song. */
export interface Cut {
  line: number
  clip: string | null
  clipStart: number
  clipEnd: number
  start: number
  end: number
  originalStart: number
  originalEnd: number
}

/** A syllable, with its distance to the nearest 16th in ms. */
export interface Hit {
  time: number
  error: number
  originalTime: number
  originalError: number
}

export interface Clip {
  length: number
  peaks: number[]
}

export interface Song {
  length: number
  peaks: { retimed: number[]; original: number[] }
  clips: Record<string, Clip>
  lines: Line[]
  cuts: Cut[]
  hits: Hit[]
}

/** Peaks are stored as 0-99, one per 10 ms. */
export const PEAKS_PER_SECOND = 100
export const PEAK_MAX = 99

export const song: Song = raw

type Range = [start: number, end: number]

/** A version of the song, or a point between them: 0 is the mix, 1 the original. */
type Version = Source | number

function between(retimed: number, original: number, version: Version): number {
  if (version === 'mix') return retimed
  return version === 'original' ? original : retimed + (original - retimed) * version
}

export const rangeOf = (item: Line | Cut, version: Version): Range => [
  between(item.start, item.originalStart, version),
  between(item.end, item.originalEnd, version),
]

export const peaksOf = (source: Source): number[] =>
  source === 'original' ? song.peaks.original : song.peaks.retimed

export const hitOf = (hit: Hit, version: Version): { time: number; error: number } => ({
  time: between(hit.time, hit.originalTime, version),
  error: between(hit.error, hit.originalError, version),
})

/** Where the first cut of a line starts. */
export const lineStart = (line: number, version: Version): number =>
  Math.min(...song.cuts.filter((cut) => cut.line === line).map((cut) => rangeOf(cut, version)[0]))

export const cutAt = (time: number, source: Source): number =>
  song.cuts.findIndex((cut) => {
    const [start, end] = rangeOf(cut, source)
    return time >= start && time < end
  })

/** The line being spoken at `time`: the last one that has started. */
export const lineAt = (time: number, source: Source): number =>
  Math.max(0, song.lines.findLastIndex((line) => time >= rangeOf(line, source)[0] - 0.03))
