import type { Letter } from '#shared/types/content'
import { allLessons } from '#content/curriculum'
import { letterById } from '#content/letters'

// Sound-alike families (Stage 6.4): letters with the same start sound (ข ค ฆ are all k). Alphabetical order
// brings a family's letters in over several sets, so a letter's card says when it joins one, naming the letters
// it sounds like that come before it on the path. The first letter of a family gets nothing, so a learner
// isn't told about letters they haven't met. Letters no longer used (ฃ ฅ) are left out: their card says so.

/** Letters in path order (the order they're taught), each once. */
const taughtOrder: readonly string[] = [...new Set(allLessons.filter(l => l.kind === 'letter').map(l => l.item))]

export interface SoundFamily {
  /** The shared start sound, e.g. 'k'. */
  sound: string
  /** This letter's place in its family on the path: 2 = the second. */
  place: number
  /** The family's letters taught before this one, in path order. */
  earlier: Letter[]
}

/** The letter's sound-alike family, or null when it is first in its family, alone, silent or no longer used. */
export function soundFamily(letterId: string): SoundFamily | null {
  const letter = letterById.get(letterId)
  if (!letter || letter.obsolete || !letter.initial) return null
  const family = taughtOrder
    .map(id => letterById.get(id)!)
    .filter(l => l.initial === letter.initial && !l.obsolete)
  const place = family.findIndex(l => l.id === letterId) + 1
  if (place < 2) return null
  return { sound: letter.initial, place, earlier: family.slice(0, place - 1) }
}

/** Every family of two or more letters in use, in path order (for the tests and the docs). */
export function soundFamilies(): Record<string, string[]> {
  const out: Record<string, string[]> = {}
  for (const id of taughtOrder) {
    const l = letterById.get(id)!
    if (l.obsolete || !l.initial) continue
    ;(out[l.initial] ??= []).push(l.char)
  }
  return Object.fromEntries(Object.entries(out).filter(([, chars]) => chars.length > 1))
}
