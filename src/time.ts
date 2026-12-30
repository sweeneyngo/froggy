/** Beat grid of "Casin" as used in the mashup, and time formatting. */
export const BEAT = 60 / 104
export const BAR = BEAT * 4
export const SIXTEENTH = BEAT / 4
export const GRID_START = 0.1225
export const ON_BEAT_MS = 20

export const isOnBeat = (errorMs: number): boolean => Math.abs(errorMs) <= ON_BEAT_MS

export function clock(seconds: number): string {
  const whole = Math.floor(Math.max(0, seconds))
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, '0')}`
}

export function preciseClock(seconds: number): string {
  const tenths = Math.round(Math.max(0, seconds) * 10)
  const rest = ((tenths % 600) / 10).toFixed(1).padStart(4, '0')
  return `${Math.floor(tenths / 600)}:${rest}`
}

/** Nearest 16th as "bar.beat.sixteenth", counted from 1. */
export function gridPosition(seconds: number): string {
  const step = Math.max(0, Math.round((seconds - GRID_START) / SIXTEENTH))
  return `${Math.floor(step / 16) + 1}.${Math.floor((step % 16) / 4) + 1}.${(step % 4) + 1}`
}

/** How far into the current beat `seconds` is, 0-1. */
export function beatPhase(seconds: number): number {
  const beats = (seconds - GRID_START) / BEAT
  return beats - Math.floor(beats)
}

/** Beat within the bar (0-3) while its light should be lit, otherwise -1. */
export function litBeat(seconds: number): number {
  const beats = (seconds - GRID_START) / BEAT
  const whole = Math.floor(beats)
  return beats - whole < 0.55 ? ((whole % 4) + 4) % 4 : -1
}

export function signedMs(ms: number): string {
  const rounded = Math.round(ms)
  if (rounded === 0) return '0 ms'
  return `${rounded > 0 ? '+' : '−'}${Math.abs(rounded)} ms`
}

export function missInWords(errorMs: number): string {
  const ms = Math.abs(Math.round(errorMs))
  if (ms === 0) return 'On the beat'
  return `${ms} ms ${errorMs > 0 ? 'late' : 'early'}`
}

export function onBeatPercent(errors: readonly number[]): number {
  if (errors.length === 0) return 0
  return Math.round((100 * errors.filter(isOnBeat).length) / errors.length)
}
