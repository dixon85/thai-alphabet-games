import { describe, expect, it } from 'vitest'
import { clusters, displayChar, fallbackClusters, isCombining, isConsonant, typedClusters } from '~/utils/thaiText'
import { drill } from '~/utils/drills'
import { seeded } from '~/utils/random'

describe('character classes', () => {
  it('recognises combining marks and consonants', () => {
    expect(isCombining('่')).toBe(true)
    expect(isCombining('ิ')).toBe(true)
    expect(isCombining('า')).toBe(false)
    expect(isConsonant('ก')).toBe(true)
    expect(isConsonant('ฮ')).toBe(true)
    expect(isConsonant('เ')).toBe(false)
  })
  it('shows combining marks on a dotted circle', () => {
    expect(displayChar('่')).toBe('◌่')
    expect(displayChar('ก')).toBe('ก')
  })
})

describe('clusters', () => {
  for (const [name, fn] of [['Intl.Segmenter', clusters], ['fallback', fallbackClusters]] as const) {
    it(`${name}: keeps marks with their consonant and covers every code point`, () => {
      const text = 'น้ำ ไก่'
      const cs = fn(text)
      expect(cs.map(c => c.text).join('')).toBe(text)
      expect(cs.find(c => c.text.startsWith('น'))?.text).toContain('้')
      expect(cs.some(c => c.text === 'ก่')).toBe(true)
      // contiguous coverage
      let pos = 0
      for (const c of cs) {
        expect(c.start).toBe(pos)
        pos = c.end
      }
      expect(pos).toBe(text.length)
    })
  }
})

describe('typedClusters', () => {
  it('marks what is typed, the character being typed (with its typed part) and what is still to come', () => {
    // ก่ is one character drawn from two code points: after ก, it's current with ก typed.
    expect(typedClusters('ก่า', 1).map(p => [p.text, p.status, p.typed, p.rest])).toEqual([
      ['ก่', 'current', 'ก', '่'],
      ['า', 'todo', '', 'า'],
    ])
    expect(typedClusters('ก่า', 2).map(p => p.status)).toEqual(['done', 'current'])
    expect(typedClusters('ก่า', 3).map(p => p.status)).toEqual(['done', 'done'])
  })
})

describe('drill', () => {
  it('only places combining marks after a consonant', () => {
    const out = drill('ฟหกดเ้่าสวง', { groups: 200, rng: seeded(7) })
    const chars = [...out]
    chars.forEach((c, i) => {
      if (isCombining(c)) expect(isConsonant(chars[i - 1] ?? ''), `${out.slice(Math.max(0, i - 3), i + 1)}`).toBe(true)
    })
  })
  it('is repeatable with a seed and uses only the given characters plus spaces', () => {
    const a = drill('กา', { rng: seeded(1) })
    expect(a).toBe(drill('กา', { rng: seeded(1) }))
    expect([...a.replaceAll(' ', '')].every(c => 'กา'.includes(c))).toBe(true)
  })
})
