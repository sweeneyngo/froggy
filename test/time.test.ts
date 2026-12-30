import { describe, expect, it } from 'vitest'
import { BAR, BEAT, GRID_START, beatPhase, clock, gridPosition, missInWords, onBeatPercent, preciseClock, signedMs } from '../src/time'

describe('grid', () => {
  it('names positions from bar 1', () => {
    expect(gridPosition(GRID_START)).toBe('1.1.1')
    expect(gridPosition(GRID_START + BAR)).toBe('2.1.1')
    expect(gridPosition(GRID_START + BAR + BEAT * 2.25)).toBe('2.3.2')
    expect(gridPosition(0)).toBe('1.1.1')
  })
  it('measures how far into a beat a time is', () => {
    expect(beatPhase(GRID_START)).toBe(0)
    expect(beatPhase(GRID_START + BEAT * 3.25)).toBeCloseTo(0.25)
    expect(beatPhase(GRID_START - BEAT * 0.25)).toBeCloseTo(0.75)
  })
  it('counts syllables on the beat', () => {
    expect(onBeatPercent([0, -20, 21, 40])).toBe(50)
    expect(onBeatPercent([])).toBe(0)
  })
})

describe('formatting', () => {
  it('carries seconds into minutes', () => {
    expect(preciseClock(59.96)).toBe('1:00.0')
    expect(preciseClock(9.04)).toBe('0:09.0')
    expect(clock(-1)).toBe('0:00')
    expect(clock(61.9)).toBe('1:01')
  })
  it('says how far off a syllable is', () => {
    expect(missInWords(12.4)).toBe('12 ms late')
    expect(missInWords(-40)).toBe('40 ms early')
    expect(missInWords(0.2)).toBe('On the beat')
  })
  it('signs milliseconds', () => {
    expect(signedMs(-64.6)).toBe('−65 ms')
    expect(signedMs(12)).toBe('+12 ms')
    expect(signedMs(-0.2)).toBe('0 ms')
  })
})
