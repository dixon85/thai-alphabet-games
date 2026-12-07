import { describe, expect, it } from 'vitest'
import { majorityInput } from '~/utils/inputMethod'
import { layoutLabel, mapLabel } from '~/utils/keyLayouts'
import { fingerFor, fingersFor, fingerClass } from '~/utils/fingers'
import { KEDMANEE_ROWS } from '~/utils/kedmanee'

describe('input method', () => {
  it('takes the method used for most key presses, keys on a tie, the fallback with none', () => {
    expect(majorityInput({ keys: 3, screen: 10 }, 'keys')).toBe('screen')
    expect(majorityInput({ keys: 5, screen: 5 }, 'screen')).toBe('keys')
    expect(majorityInput({ keys: 0, screen: 0 }, 'screen')).toBe('screen')
  })
})

describe('key names', () => {
  it('uses the letters printed on German and French keyboards', () => {
    expect(layoutLabel('de', 'KeyY', 'Y')).toBe('Z')
    expect(layoutLabel('de', 'Semicolon', ';')).toBe('Ö')
    expect(layoutLabel('fr', 'KeyQ', 'Q')).toBe('A')
    expect(layoutLabel('fr', 'Semicolon', ';')).toBe('M')
    expect(layoutLabel('fr', 'KeyD', 'D')).toBe('D')
    expect(layoutLabel('us', 'Quote', "'")).toBe("'")
  })
  it('capitalises names from the browser, and keeps digits as printed', () => {
    expect(mapLabel('KeyY', 'z', 'Y')).toBe('Z')
    expect(mapLabel('Digit1', '&', '1')).toBe('1')
    expect(mapLabel('KeyA', undefined, 'A')).toBe('A')
  })
})

describe('finger guide', () => {
  it('assigns a finger to every key on the layout', () => {
    for (const row of KEDMANEE_ROWS) for (const [code] of row) expect(fingerFor(code), code).toBeDefined()
  })
  it('uses the home-row fingers and the other hand’s little finger for Shift', () => {
    expect(fingerFor('KeyF')).toEqual({ hand: 'left', finger: 'index' })
    expect(fingerFor('KeyJ')).toEqual({ hand: 'right', finger: 'index' })
    expect(fingersFor('KeyD', true)).toEqual([{ hand: 'left', finger: 'middle' }, { hand: 'right', finger: 'pinky' }])
    expect(fingerClass('Quote')).toBe('finger--pinky')
    expect(fingerClass('Space')).toBeUndefined()
  })
})
