import { describe, expect, it } from 'vitest'
import { seeded } from '~/utils/random'
import { keyShape, noRepeats, poolsFrom, syllableGroup } from '~/utils/syllableDrill'

const pools = poolsFrom(['ก', 'ด', 'ห', 'ส', 'า', 'เ', 'ว'])
const groups = (key: string | null) => Array.from({ length: 200 }, (_, i) => syllableGroup(key, pools, seeded(i + 1)))

describe('syllable-shaped drill groups', () => {
  it('sorts keys by where they sit in a syllable', () => {
    expect(['ก', 'เ', 'า', '่', 'ิ', '๕'].map(keyShape)).toEqual(['consonant', 'leading', 'following', 'tone', 'onConsonant', 'other'])
  })

  it('puts a consonant in every shape it can take, never twice running', () => {
    const all = groups('ค')
    expect(all.every(g => g.includes('ค') && [...g].length >= 2 && [...g].length <= 4 && noRepeats(g))).toBe(true)
    expect(all.some(g => g.startsWith('เค'))).toBe(true) // a vowel written before it
    expect(all.some(g => g.startsWith('คา'))).toBe(true) // a vowel after it
  })

  it('writes a leading vowel before a consonant, and a following vowel after one', () => {
    for (const g of groups('แ')) expect(g[0]).toBe('แ')
    for (const g of groups('ำ')) expect(/^[ก-ฮ]ำ/.test(g), g).toBe(true)
  })

  it('puts a tone mark or a vowel above or below on a consonant', () => {
    for (const g of [...groups('่'), ...groups('ิ')]) expect(/^[ก-ฮ][่ิ]/.test(g), g).toBe(true)
  })

  it('builds known-key groups without the new key', () => {
    for (const g of groups(null)) expect([...g].length).toBeGreaterThanOrEqual(2)
  })

  it('never starts a group with the key the last one ended with', () => {
    for (let i = 1; i < 100; i++) expect(syllableGroup('ค', pools, seeded(i), 'ด').startsWith('ด')).toBe(false)
  })
})
