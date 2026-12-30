const still = window.matchMedia('(prefers-reduced-motion: reduce)')

const easeOut = (t: number): number => 1 - (1 - t) ** 3

/** A number that eases to its next value, or jumps there when reduced motion is on. */
export class Glide {
  private from: number
  private to: number
  private start = -Infinity
  private readonly duration: number

  constructor(value: number, duration: number) {
    this.from = value
    this.to = value
    this.duration = duration
  }

  get moving(): boolean {
    return performance.now() - this.start < this.duration
  }

  get value(): number {
    if (!this.moving) return this.to
    const progress = (performance.now() - this.start) / this.duration
    return this.from + (this.to - this.from) * easeOut(progress)
  }

  go(to: number, from = this.value): void {
    this.from = from
    this.to = to
    this.start = still.matches || from === to ? -Infinity : performance.now()
  }
}

/** Slides new text in. */
export function swapText(element: HTMLElement, text: string): void {
  element.textContent = text
  if (still.matches) return
  element.animate(
    [
      { opacity: 0, transform: 'translateY(8px)' },
      { opacity: 1, transform: 'none' },
    ],
    { duration: 240, easing: 'cubic-bezier(0.2, 0.8, 0.2, 1)' },
  )
}

/** 1 on the beat, fading to 0 before the next one. */
export const pulse = (beatPhase: number): number => (still.matches ? 0 : Math.max(0, 1 - beatPhase * 1.8) ** 2)
