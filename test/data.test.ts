import { existsSync, readdirSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { cutAt, lineAt, song } from '../src/data'
import { onBeatPercent } from '../src/time'

const audio = (file: string): string => `public/audio/${file}.mp3`

describe('song data', () => {
  it('ships every recording it refers to, and nothing else', () => {
    const expected = ['mix', 'voice', 'original', 'separated', ...Object.keys(song.clips)]
    for (const file of expected) expect(existsSync(audio(file)), file).toBe(true)
    expect(readdirSync('public/audio')).toHaveLength(expected.length)
  })
  it('has lines in order, each with a cut', () => {
    song.lines.forEach((line, i) => {
      expect(line.end).toBeGreaterThan(line.start)
      if (i > 0) expect(line.start).toBeGreaterThanOrEqual(song.lines[i - 1].start)
      expect(song.cuts.some((cut) => cut.line === i), line.text).toBe(true)
    })
  })
  it('has cuts that fit inside their recording', () => {
    for (const cut of song.cuts) {
      expect(cut.end).toBeGreaterThan(cut.start)
      if (cut.clip === null) continue
      expect(cut.clipStart).toBeGreaterThanOrEqual(0)
      expect(cut.clipEnd).toBeGreaterThan(cut.clipStart)
      expect(cut.clipStart).toBeLessThan(song.clips[cut.clip].length)
    }
  })
  it('lands the voice on the beat', () => {
    expect(onBeatPercent(song.hits.map((hit) => hit.error))).toBeGreaterThanOrEqual(90)
    expect(onBeatPercent(song.hits.map((hit) => hit.originalError))).toBeLessThan(50)
  })
  it('finds cuts and lines by time', () => {
    const [cut] = song.cuts
    expect(cutAt((cut.start + cut.end) / 2, 'mix')).toBe(0)
    expect(cutAt(-1, 'mix')).toBe(-1)
    expect(lineAt(0, 'mix')).toBe(0)
    expect(lineAt(song.length, 'original')).toBe(song.lines.length - 1)
  })
})
