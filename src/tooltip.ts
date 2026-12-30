/** Explains the parts of the page: any element with a `data-tip` gets a tooltip. */
const HOVER_DELAY = 350
const TOUCH_TIME = 2800
const MARGIN = 10
/** Wide elements show their tip at the pointer instead of the middle. */
const WIDE = 240

interface Point {
  x: number
  y: number
}

const bubble = document.createElement('div')
bubble.id = 'tooltip'
bubble.role = 'tooltip'
bubble.hidden = true

let target: HTMLElement | null = null
let point: Point = { x: 0, y: 0 }
let timer = 0
/** Controls explain themselves on the first tap only, so tips don't get in the way. */
const tapped = new WeakSet<HTMLElement>()

const isShown = (): boolean => bubble.hidden === false

const tipped = (event: Event): HTMLElement | null =>
  event.target instanceof Element ? event.target.closest<HTMLElement>('[data-tip]') : null

function place(element: HTMLElement): void {
  const box = element.getBoundingClientRect()
  const wide = box.width > WIDE
  const anchor = wide ? { x: point.x, top: point.y - 6, bottom: point.y + 18 } : { x: box.x + box.width / 2, top: box.top, bottom: box.bottom }
  const { width, height } = bubble.getBoundingClientRect()
  const left = Math.min(anchor.x - width / 2, document.documentElement.clientWidth - width - MARGIN)
  const above = anchor.top - height - 8
  bubble.style.left = `${Math.max(MARGIN, left)}px`
  bubble.style.top = `${above < MARGIN ? anchor.bottom + 8 : above}px`
}

function hide(): void {
  clearTimeout(timer)
  target?.removeAttribute('aria-describedby')
  target = null
  bubble.hidden = true
}

function show(element: HTMLElement): void {
  bubble.textContent = element.dataset['tip'] ?? ''
  bubble.hidden = bubble.textContent === ''
  element.setAttribute('aria-describedby', bubble.id)
  place(element)
}

function onHover(event: PointerEvent): void {
  if (event.pointerType === 'touch') return
  const element = tipped(event)
  if (element === target) return
  const delay = isShown() ? 0 : HOVER_DELAY
  hide()
  target = element
  if (element) {
    timer = window.setTimeout(() => {
      show(element)
    }, delay)
  }
}

function onTap(event: PointerEvent): void {
  hide()
  const element = tipped(event)
  if (event.pointerType !== 'touch' || !element || tapped.has(element)) return
  if (element.matches('button, canvas:not([role])')) tapped.add(element)
  point = { x: event.clientX, y: event.clientY }
  target = element
  show(element)
  timer = window.setTimeout(hide, TOUCH_TIME)
}

/** Changes an element's tip, also while it is showing. */
export function setTip(element: HTMLElement, text: string): void {
  if (element.dataset['tip'] === text) return
  element.dataset['tip'] = text
  if (element === target) show(element)
}

export function enableTooltips(): void {
  document.body.append(bubble)
  document.addEventListener('pointerover', onHover)
  document.addEventListener('pointermove', (event) => {
    if (event.pointerType === 'touch') return
    point = { x: event.clientX, y: event.clientY }
    if (target && isShown()) place(target)
  })
  document.addEventListener('click', onTap)
  document.addEventListener('focusin', (event) => {
    const element = tipped(event)
    if (!element || !element.matches(':focus-visible')) return
    hide()
    target = element
    show(element)
  })
  document.addEventListener('focusout', hide)
  document.documentElement.addEventListener('pointerleave', hide)
  document.addEventListener('scroll', hide, { passive: true })
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') hide()
  })
}
