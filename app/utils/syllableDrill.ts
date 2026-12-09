// Typing drill groups in the shape of Thai syllables (Stage 5.3.4): short groups of 2–4 keys, separated by
// spaces, built the way Thai is written: a consonant with a vowel after it (คา), a vowel written before it (เค),
// a mark on it (ค่), or a second consonant (คด). They aren't always real words, but they train the movements real
// Thai needs: typing a consonant straight into its vowel or tone mark. A space after every key would make half
// the key presses Space, and Thai only puts spaces between phrases.
import { isCombining, isConsonant } from './thaiText'
import { pick, type Rng } from './random'

/** Vowels written before the consonant they're said after. */
const LEADING = new Set(['เ', 'แ', 'โ', 'ใ', 'ไ'])
/** Vowels written after the consonant, on the line. */
const FOLLOWING = new Set(['า', 'ำ', 'ะ', 'ๅ'])
/** Tone marks: they can sit on a consonant that has a following vowel (ก่า). */
const TONE = new Set(['่', '้', '๊', '๋'])

export type KeyShape = 'consonant' | 'leading' | 'following' | 'tone' | 'onConsonant' | 'other'

export function keyShape(char: string): KeyShape {
  if (isConsonant(char)) return 'consonant'
  if (LEADING.has(char)) return 'leading'
  if (FOLLOWING.has(char)) return 'following'
  if (TONE.has(char)) return 'tone'
  if (isCombining(char)) return 'onConsonant'
  return 'other'
}

export interface DrillPools {
  consonants: readonly string[]
  leading: readonly string[]
  following: readonly string[]
}

/** The known keys sorted by shape, in order (so earlier, weaker keys stay first). */
export function poolsFrom(keys: readonly string[]): DrillPools {
  return {
    consonants: keys.filter(isConsonant),
    leading: keys.filter(c => LEADING.has(c)),
    following: keys.filter(c => FOLLOWING.has(c)),
  }
}

const FALLBACK: DrillPools = { consonants: ['ก', 'ด', 'ห', 'ส', 'ว'], leading: ['เ'], following: ['า'] }

/** A key from a pool, the first three (the weakest) twice as likely, avoiding `not`. */
function from(pool: readonly string[], fallback: readonly string[], not: readonly string[], rng: Rng): string {
  const source = (pool.length ? pool : fallback).filter(c => !not.includes(c))
  const usable = source.length ? source : fallback.filter(c => !not.includes(c))
  const weighted = usable.flatMap((c, i) => (i < 3 ? [c, c] : [c]))
  return pick(weighted.length ? weighted : fallback, rng)
}

/**
 * One group with `key` in it (or, with key null, one of known keys only). `avoid` is the key typed just before
 * the group (the end of the last one), so no key is typed twice running, even across a space.
 */
export function syllableGroup(key: string | null, pools: DrillPools, rng: Rng, avoid?: string): string {
  const c = (not: readonly string[] = []) => from(pools.consonants, FALLBACK.consonants, not, rng)
  const f = (not: readonly string[] = []) => from(pools.following, FALLBACK.following, not, rng)
  const l = (not: readonly string[] = []) => from(pools.leading, FALLBACK.leading, not, rng)
  const twoWays = rng() < 0.5
  const not = key ? [key] : []
  const firstNot = avoid ? [...not, avoid] : not
  if (key === null) {
    // Known keys only: a consonant with a following vowel, or a leading vowel with a consonant.
    if (twoWays || !pools.leading.length) {
      const first = c(firstNot)
      return first + f([first])
    }
    const lead = l(firstNot)
    return lead + c([lead])
  }
  switch (keyShape(key)) {
    case 'consonant': {
      // คา, เค, ค่า, or a consonant pair: never ค next to ค.
      const r = rng()
      if (r < 0.35 && avoid !== key) return key + f(not)
      if (r < 0.6) {
        const lead = l([...firstNot])
        return lead + key
      }
      if (r < 0.8 && avoid !== key) return key + c(not) + f()
      const first = c(firstNot)
      return first + key
    }
    case 'following': {
      const first = c(firstNot)
      return twoWays ? first + key : first + key + c([first])
    }
    case 'leading': {
      // เ comes first, so it can't follow itself across a space either way.
      const next = c()
      return twoWays ? key + next : key + next + c([next])
    }
    case 'tone': {
      // On a consonant, with a following vowel half the time: ก่, ก่า.
      const first = c(firstNot)
      return twoWays ? first + key : first + key + f()
    }
    case 'onConsonant': {
      // A vowel or mark above or below: on a consonant, often closed by another (กิน).
      const first = c(firstNot)
      return twoWays ? first + key : first + key + c([first])
    }
    default: {
      const first = c(firstNot)
      return first + key
    }
  }
}

/** True if no key is typed twice running, spaces aside. */
export function noRepeats(text: string): boolean {
  const keys = [...text.replace(/ /g, '')]
  return keys.every((k, i) => k !== keys[i - 1])
}
