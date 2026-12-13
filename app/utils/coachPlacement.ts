/**
 * Where a card tip's panel goes, and how far to scroll (Stage 6.4). The panel sits on the side of the screen
 * away from the part it's about: at the bottom for parts near the top of the card (the picture, the name), at
 * the top for parts lower down (the sounds, the key, the example words). Scrolling is the fallback, when the
 * part doesn't fit beside the panel on either side as the page stands. On a phone the panel can be a third of
 * the visible height, and browser bars take more (a tester's Galaxy A05s, Chrome with its new bottom bar), so
 * the 6.3 rule of scrolling the part to the middle of the screen left it half under the panel.
 */
export type CoachSide = 'top' | 'bottom'

export interface CoachLayout {
  /** The visible height of the page: the browser's viewport, between its bars. */
  viewport: number
  /** The part's top and bottom, relative to the viewport (several elements: the box around them all). */
  target: { top: number, bottom: number }
  /** The panel's height. */
  panel: number
  /** How far the page can scroll from here: up (to its top) and down (to its end). */
  canScroll: { up: number, down: number }
  /** The side the panel is on now: kept when it works, so the panel doesn't jump between tips for nothing. */
  current: CoachSide
  /** Space kept between the part and the panel or the screen's edge. */
  gap?: number
}

export interface CoachPlacement {
  side: CoachSide
  /** Pixels to scroll (positive: down the page); 0 when the part already fits. */
  scroll: number
}

/** How many pixels of the part would be hidden by the panel, or off screen, on `side` after scrolling `scroll`. */
export function hiddenPart(l: CoachLayout, side: CoachSide, scroll: number): number {
  const gap = l.gap ?? 12
  const top = l.target.top - scroll
  const bottom = l.target.bottom - scroll
  const from = (side === 'top' ? l.panel : 0) + gap
  const to = (side === 'bottom' ? l.viewport - l.panel : l.viewport) - gap
  return Math.max(0, from - top) + Math.max(0, bottom - to)
}

/** The scroll that brings the part into the space beside the panel on `side`, within how far the page can scroll. */
function scrollFor(l: CoachLayout, side: CoachSide): number {
  const gap = l.gap ?? 12
  const from = (side === 'top' ? l.panel : 0) + gap
  const to = (side === 'bottom' ? l.viewport - l.panel : l.viewport) - gap
  const height = l.target.bottom - l.target.top
  let scroll = 0
  // A part taller than the space shows from its top.
  if (l.target.top < from || height > to - from) scroll = l.target.top - from
  else if (l.target.bottom > to) scroll = l.target.bottom - to
  return Math.round(Math.min(l.canScroll.down, Math.max(-l.canScroll.up, scroll)))
}

export function placeCoach(l: CoachLayout): CoachPlacement {
  const other: CoachSide = l.current === 'top' ? 'bottom' : 'top'
  // 1. No scroll needed: the current side if the part fits beside it, else the other side.
  for (const side of [l.current, other]) {
    if (hiddenPart(l, side, 0) === 0) return { side, scroll: 0 }
  }
  // 2. Scroll: the side away from the part (its middle in the top half → panel at the bottom), unless the other
  //    side hides less of it once scrolled (near the page's top or end, where it can't scroll far).
  const middle = (l.target.top + l.target.bottom) / 2
  const away: CoachSide = middle < l.viewport / 2 ? 'bottom' : 'top'
  const plans = ([away, away === 'top' ? 'bottom' : 'top'] as CoachSide[]).map((side) => {
    const scroll = scrollFor(l, side)
    return { side, scroll, hidden: hiddenPart(l, side, scroll) }
  })
  const best = plans.reduce((a, b) => (b.hidden < a.hidden ? b : a))
  return { side: best.side, scroll: best.scroll }
}
