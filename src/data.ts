import raw from './data/song.json'

export type Source = 'mix' | 'voice' | 'original'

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

export const rangeOf = (item: Line | Cut, source: Source): Range =>
  source === 'original' ? [item.originalStart, item.originalEnd] : [item.start, item.end]

export const peaksOf = (source: Source): number[] =>
  source === 'original' ? song.peaks.original : song.peaks.retimed

export const hitOf = (hit: Hit, source: Source): { time: number; error: number } =>
  source === 'original' ? { time: hit.originalTime, error: hit.originalError } : hit

export const cutAt = (time: number, source: Source): number =>
  song.cuts.findIndex((cut) => {
    const [start, end] = rangeOf(cut, source)
    return time >= start && time < end
  })

/** The line being spoken at `time`: the last one that has started. */
export const lineAt = (time: number, source: Source): number =>
  Math.max(0, song.lines.findLastIndex((line) => time >= rangeOf(line, source)[0] - 0.03))
