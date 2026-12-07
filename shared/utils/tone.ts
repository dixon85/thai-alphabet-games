import type { ConsonantClass, Tone, ToneMark, VowelLength } from '../types/content'

export interface SyllableFacts {
  /** Class of the initial consonant, after any leading ห or อ has been applied. */
  cls: ConsonantClass
  /** Live = ends in a long vowel or a sonorant final (ง น ม ย ว). Dead = short vowel or a stop final (k, t, p). */
  live: boolean
  length: VowelLength
  mark: ToneMark
}

/**
 * The Thai tone rules. One function drives the Tone Calculator, the concept lessons and the tone on every card.
 * Returns `null` for combinations Thai doesn't use (mai tri / mai chattawa on high or low class).
 */
export function toneOf({ cls, live, length, mark }: SyllableFacts): Tone | null {
  switch (mark) {
    case 'ek':
      return cls === 'low' ? 'falling' : 'low'
    case 'tho':
      return cls === 'low' ? 'high' : 'falling'
    case 'tri':
      return cls === 'mid' ? 'high' : null
    case 'chattawa':
      return cls === 'mid' ? 'rising' : null
    case 'none':
      if (live) {
        return cls === 'high' ? 'rising' : 'mid'
      }
      if (cls === 'low') {
        return length === 'short' ? 'high' : 'falling'
      }
      return 'low'
  }
}

/** Is a syllable live? A short vowel with no final is dead; so is any stop final. */
export function isLive(length: VowelLength, finalGroup: 'k' | 't' | 'p' | 'ng' | 'n' | 'm' | 'y' | 'w' | null): boolean {
  if (finalGroup === null) return length === 'long'
  return !['k', 't', 'p'].includes(finalGroup)
}

/** A leading ห makes a low-class sonorant follow high-class rules; a leading อ (only before ย) follows mid-class rules. */
export function effectiveClass(cls: ConsonantClass, leading: 'ห' | 'อ' | null): ConsonantClass {
  if (leading === 'ห') return 'high'
  if (leading === 'อ') return 'mid'
  return cls
}

export const toneMarkChar: Readonly<Record<Exclude<ToneMark, 'none'>, string>> = {
  ek: '่',
  tho: '้',
  tri: '๊',
  chattawa: '๋',
}
