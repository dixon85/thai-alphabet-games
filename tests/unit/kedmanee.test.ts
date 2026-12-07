import { describe, expect, it } from 'vitest'
import { letters } from '#content/letters'
import { charForKey, keyForChar, keyLabel, thaiCharFromEvent, KEDMANEE_ROWS } from '~/utils/kedmanee'

const base = { ctrlKey: false, metaKey: false, altKey: false }

describe('Kedmanee layout', () => {
  it('places every one of the 44 consonants on a key', () => {
    for (const l of letters) expect(keyForChar(l.char), l.char).toBeDefined()
  })

  it('has unique characters across the layout', () => {
    const chars = KEDMANEE_ROWS.flat().flatMap(k => [k[1], k[2]])
    expect(new Set(chars).size).toBe(chars.length)
  })

  it('maps the home row', () => {
    expect([...'ASDFGHJKL'].map(c => charForKey(`Key${c}`, false)).join('')).toBe('ฟหกดเ้่าส')
    expect(charForKey('Semicolon', false)).toBe('ว')
    expect(charForKey('Quote', false)).toBe('ง')
  })

  it('labels shifted keys', () => {
    expect(keyLabel('ก')).toBe('D')
    expect(keyLabel('ซ')).toBe('Shift + ;')
    expect(keyLabel(' ')).toBe('Space')
  })
})

describe('thaiCharFromEvent', () => {
  it('maps a Latin layout key through Kedmanee', () => {
    expect(thaiCharFromEvent({ ...base, key: 'd', code: 'KeyD', shiftKey: false })).toBe('ก')
    expect(thaiCharFromEvent({ ...base, key: 'V', code: 'KeyV', shiftKey: true })).toBe('ฮ')
  })
  it('uses the Thai character directly when the system Thai layout is on', () => {
    expect(thaiCharFromEvent({ ...base, key: 'ก', code: 'KeyD', shiftKey: false })).toBe('ก')
  })
  it('ignores shortcuts and IME composition', () => {
    expect(thaiCharFromEvent({ ...base, ctrlKey: true, key: 'd', code: 'KeyD', shiftKey: false })).toBeNull()
    expect(thaiCharFromEvent({ ...base, key: 'Process', code: 'KeyD', shiftKey: false, keyCode: 229 })).toBeNull()
  })
  it('returns null for keys outside the layout', () => {
    expect(thaiCharFromEvent({ ...base, key: 'Enter', code: 'Enter', shiftKey: false })).toBeNull()
  })
})
