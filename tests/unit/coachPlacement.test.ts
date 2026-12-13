import { describe, expect, it } from 'vitest'
import { hiddenPart, placeCoach, type CoachLayout } from '~/utils/coachPlacement'

// Stage 6.4: a card tip's panel goes on the side away from the part it's about; scrolling is the fallback.
// An iPhone SE in Safari: 548 px of page; a long tip's panel about 200 px.
const se = (target: { top: number, bottom: number }, more: Partial<CoachLayout> = {}): CoachLayout => ({
  viewport: 548,
  target,
  panel: 200,
  canScroll: { up: 0, down: 400 },
  current: 'bottom',
  ...more,
})

describe('placeCoach', () => {
  it('keeps the panel at the bottom for a part near the top (the picture)', () => {
    expect(placeCoach(se({ top: 60, bottom: 220 }))).toEqual({ side: 'bottom', scroll: 0 })
  })

  it('moves the panel to the top for a part lower down (the key), without scrolling', () => {
    expect(placeCoach(se({ top: 470, bottom: 520 }))).toEqual({ side: 'top', scroll: 0 })
  })

  it('stays on the side it is on when the part fits there, so it doesn\'t jump for nothing', () => {
    expect(placeCoach(se({ top: 250, bottom: 300 }, { current: 'top' }))).toEqual({ side: 'top', scroll: 0 })
    expect(placeCoach(se({ top: 250, bottom: 300 }, { current: 'bottom' }))).toEqual({ side: 'bottom', scroll: 0 })
  })

  it('scrolls when the part fits beside the panel on neither side (a part in the middle, a tall panel)', () => {
    const layout = se({ top: 200, bottom: 360 }, { panel: 260 })
    const { side, scroll } = placeCoach(layout)
    expect(hiddenPart(layout, side, scroll)).toBe(0)
    expect(scroll).not.toBe(0)
  })

  it('shows a part taller than the space from its top', () => {
    const layout = se({ top: 40, bottom: 500 })
    const { side, scroll } = placeCoach(layout)
    expect(side).toBe('bottom')
    expect(layout.target.top - scroll).toBe(12)
  })

  it('never scrolls further than the page can, and then picks the side that hides least', () => {
    // At the page's end, a part near the bottom can't scroll up past the panel: the panel goes to the top.
    const { side, scroll } = placeCoach(se({ top: 330, bottom: 520 }, { panel: 230, canScroll: { up: 300, down: 0 } }))
    expect(side).toBe('top')
    expect(scroll).toBeLessThanOrEqual(0)
  })
})

describe('hiddenPart', () => {
  it('counts what the panel or the screen\'s edge would cover', () => {
    expect(hiddenPart(se({ top: 300, bottom: 400 }), 'bottom', 0)).toBe(400 - (548 - 200 - 12))
    expect(hiddenPart(se({ top: 100, bottom: 150 }), 'top', 0)).toBe(200 + 12 - 100)
    expect(hiddenPart(se({ top: 100, bottom: 150 }), 'bottom', 0)).toBe(0)
  })
})
