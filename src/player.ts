import { BEAT, GRID_START } from './time'

export type Mode = 'idle' | 'song' | 'clip'

export interface PlayRequest {
  file: string
  from: number
  length: number
  mode: 'song' | 'clip'
}

const url = (file: string): string => `${import.meta.env.BASE_URL}audio/${file}.mp3`

/** Plays one stretch of one file at a time, with an optional metronome over the song. */
export class Player {
  mode: Mode = 'idle'
  metronome = false
  private readonly context = new AudioContext()
  private readonly buffers = new Map<string, Promise<AudioBuffer>>()
  private readonly onEnd: (mode: Mode, at: number) => void
  private node: AudioBufferSourceNode | null = null
  private clicks: GainNode | null = null
  private startedAt = 0
  private request = 0

  constructor(onEnd: (mode: Mode, at: number) => void) {
    this.onEnd = onEnd
  }

  /** Position in the file that is playing. */
  get time(): number {
    return this.context.currentTime - this.startedAt
  }

  load(file: string): Promise<AudioBuffer> {
    const known = this.buffers.get(file)
    if (known) return known
    const buffer = this.fetch(file).catch((error: unknown) => {
      this.buffers.delete(file)
      throw error
    })
    this.buffers.set(file, buffer)
    return buffer
  }

  stop(): void {
    this.request += 1
    this.mode = 'idle'
    this.clicks?.disconnect()
    this.clicks = null
    const { node } = this
    this.node = null
    node?.stop()
  }

  /** Resolves to false when something else was started or stopped while loading. */
  async play({ file, from, length, mode }: PlayRequest): Promise<boolean> {
    this.stop()
    const { request } = this
    void this.context.resume()
    const buffer = await this.load(file)
    if (request !== this.request) return false

    const start = Math.max(0, from)
    const node = new AudioBufferSourceNode(this.context, { buffer })
    node.connect(this.context.destination)
    node.start(0, start, length)
    node.addEventListener('ended', () => {
      if (this.node !== node) return
      this.stop()
      this.onEnd(mode, start + length)
    })
    this.node = node
    this.mode = mode
    this.startedAt = this.context.currentTime - start
    if (mode === 'song' && this.metronome) this.scheduleClicks(start, length)
    return true
  }

  private async fetch(file: string): Promise<AudioBuffer> {
    const response = await fetch(url(file))
    if (!response.ok) throw new Error(`${file}: ${response.status}`)
    return this.context.decodeAudioData(await response.arrayBuffer())
  }

  private scheduleClicks(from: number, length: number): void {
    const out = new GainNode(this.context, { gain: 0.35 })
    out.connect(this.context.destination)
    this.clicks = out
    const first = Math.max(0, Math.ceil((from - GRID_START) / BEAT))
    for (let beat = first; GRID_START + beat * BEAT < from + length; beat += 1) {
      const at = this.startedAt + GRID_START + beat * BEAT
      const tone = new OscillatorNode(this.context, { frequency: beat % 4 === 0 ? 1650 : 1100 })
      const envelope = new GainNode(this.context)
      envelope.gain.setValueAtTime(1, at)
      envelope.gain.exponentialRampToValueAtTime(0.001, at + 0.045)
      tone.connect(envelope).connect(out)
      tone.start(at)
      tone.stop(at + 0.05)
    }
  }
}
