import { describe, expect, it } from 'vitest'
import type { ConsonantClass, Tone, ToneMark, VowelLength } from '#shared/types/content'
import { effectiveClass, isLive, toneOf } from '#shared/utils/tone'

type Case = [ConsonantClass, boolean, VowelLength, ToneMark, Tone | null]

// The full table from the Functional spec: every class × live/dead × length × mark.
const table: Case[] = [
  // No mark
  ['mid', true, 'long', 'none', 'mid'],
  ['mid', true, 'short', 'none', 'mid'], // short vowel + sonorant final (e.g. กิน)
  ['mid', false, 'short', 'none', 'low'],
  ['mid', false, 'long', 'none', 'low'],
  ['high', true, 'long', 'none', 'rising'],
  ['high', false, 'short', 'none', 'low'],
  ['high', false, 'long', 'none', 'low'],
  ['low', true, 'long', 'none', 'mid'],
  ['low', false, 'short', 'none', 'high'],
  ['low', false, 'long', 'none', 'falling'],
  // Mai ek
  ['mid', true, 'long', 'ek', 'low'],
  ['high', true, 'long', 'ek', 'low'],
  ['low', true, 'long', 'ek', 'falling'],
  // Mai tho
  ['mid', true, 'long', 'tho', 'falling'],
  ['high', true, 'long', 'tho', 'falling'],
  ['low', true, 'long', 'tho', 'high'],
  // Mai tri and mai chattawa: mid class only
  ['mid', true, 'long', 'tri', 'high'],
  ['mid', true, 'long', 'chattawa', 'rising'],
  ['high', true, 'long', 'tri', null],
  ['low', true, 'long', 'chattawa', null],
]

describe('toneOf', () => {
  it.each(table)('%s class, live=%s, %s vowel, mark %s → %s', (cls, live, length, mark, expected) => {
    expect(toneOf({ cls, live, length, mark })).toBe(expected)
  })

  it('reads real words correctly', () => {
    // พ่อ: low class, live (long -อ), mai ek → falling
    expect(toneOf({ cls: 'low', live: true, length: 'long', mark: 'ek' })).toBe('falling')
    // รัก: low class, dead (short + k), no mark → high
    expect(toneOf({ cls: 'low', live: false, length: 'short', mark: 'none' })).toBe('high')
    // มาก: low class, dead (long + k), no mark → falling
    expect(toneOf({ cls: 'low', live: false, length: 'long', mark: 'none' })).toBe('falling')
    // ขา: high class, live, no mark → rising
    expect(toneOf({ cls: 'high', live: true, length: 'long', mark: 'none' })).toBe('rising')
  })
})

describe('isLive', () => {
  it('treats an open long vowel as live and an open short vowel as dead', () => {
    expect(isLive('long', null)).toBe(true)
    expect(isLive('short', null)).toBe(false)
  })
  it('treats sonorant finals as live and stop finals as dead', () => {
    for (const f of ['ng', 'n', 'm', 'y', 'w'] as const) expect(isLive('short', f)).toBe(true)
    for (const f of ['k', 't', 'p'] as const) expect(isLive('long', f)).toBe(false)
  })
})

describe('effectiveClass', () => {
  it('applies a leading ห (หนู → high) and a leading อ (อย่า → mid)', () => {
    expect(effectiveClass('low', 'ห')).toBe('high')
    expect(effectiveClass('low', 'อ')).toBe('mid')
    expect(effectiveClass('low', null)).toBe('low')
  })
  it('makes หนู rising and อย่า low', () => {
    expect(toneOf({ cls: effectiveClass('low', 'ห'), live: true, length: 'long', mark: 'none' })).toBe('rising')
    expect(toneOf({ cls: effectiveClass('low', 'อ'), live: true, length: 'long', mark: 'ek' })).toBe('low')
  })
})
