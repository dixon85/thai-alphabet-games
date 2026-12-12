import type { FinalGroup } from '#shared/types/content'
import type { GameId } from '#shared/types/progress'
import { letterById, letters } from '#content/letters'
import { vowelById, vowels } from '#content/vowels'
import { letterDistractors, vowelLabel } from './questions'
import { pick, shuffle, spreadOut, type Rng } from './random'

/**
 * Formats for the quick quiz used outside the games: the lesson warm-up, the placement check,
 * Practise my weakest, Practise again, the short/long sort and the final-sound check.
 */
export type QuickFormat = 'letterName' | 'nameLetter' | 'letterClass' | 'vowelSound' | 'shortLong' | 'finalSound'

export interface QuickQuestion {
  itemId: string
  format: QuickFormat
  /** Option ids: letter ids, vowel ids, a class, a length or a final sound, depending on the format. */
  optionIds: string[]
  answerId: string
}

/** The game each format counts as when it is saved (for "weakest game" on results pages). */
export const FORMAT_GAME: Record<QuickFormat, GameId> = {
  letterName: 'sound-quiz',
  nameLetter: 'sound-quiz',
  letterClass: 'class-sort',
  vowelSound: 'vowel-match',
  shortLong: 'vowel-match',
  finalSound: 'tone-calculator',
}

const FINALS: Exclude<FinalGroup, null>[] = ['k', 't', 'p', 'ng', 'n', 'm', 'y', 'w']

/** A mixed format for an item: letters rotate between name, reverse and class; vowels ask their sound. */
export function formatFor(itemId: string, rng: Rng = Math.random): QuickFormat {
  if (vowelById.has(itemId)) return 'vowelSound'
  return pick(['letterName', 'nameLetter', 'letterClass'] as const, rng)
}

export function quickQuestion(itemId: string, format: QuickFormat, known: readonly string[] = [], rng: Rng = Math.random): QuickQuestion {
  switch (format) {
    case 'letterName':
    case 'nameLetter': {
      const target = letterById.get(itemId)!
      // Look-alikes first, so similar shapes are told apart (interleaving).
      const wrong = letterDistractors(target, { known, lookAlike: true, count: 3, rng })
      return { itemId, format, optionIds: shuffle([itemId, ...wrong], rng), answerId: itemId }
    }
    case 'letterClass':
      return { itemId, format, optionIds: ['mid', 'high', 'low'], answerId: letterById.get(itemId)!.class }
    case 'finalSound': {
      const answer = letterById.get(itemId)!.final ?? 'k'
      const wrong = shuffle(FINALS.filter(f => f !== answer), rng).slice(0, 3)
      return { itemId, format, optionIds: shuffle([answer, ...wrong], rng), answerId: answer }
    }
    case 'shortLong':
      return { itemId, format, optionIds: ['short', 'long'], answerId: vowelById.get(itemId)!.length }
    case 'vowelSound': {
      const target = vowelById.get(itemId)!
      const options = [target]
      const partner = target.pairId ? vowelById.get(target.pairId) : undefined
      const pool = [...(partner ? [partner] : []), ...shuffle(known.map(id => vowelById.get(id)).filter(v => !!v), rng), ...shuffle(vowels, rng)]
      for (const v of pool) {
        if (options.length >= 4) break
        if (!options.some(o => vowelLabel(o) === vowelLabel(v))) options.push(v)
      }
      return { itemId, format, optionIds: shuffle(options.map(o => o.id), rng), answerId: itemId }
    }
  }
}

/** Questions for a list of items, each in a mixed format, with distractors from what's known. */
export function quickQuestions(items: readonly string[], known: readonly string[], rng: Rng = Math.random, format?: QuickFormat): QuickQuestion[] {
  return items.filter(id => letterById.has(id) || vowelById.has(id)).map(id => quickQuestion(id, format ?? formatFor(id, rng), known, rng))
}

/**
 * `count` questions: half on the first item (the lesson's own), half cycling through the others, never the
 * same item twice running (Stage 6.3). With a single item there's nothing to mix in, so it's asked once: a
 * repeat straight after the answer tests nothing.
 */
export function repeatQuestions(items: readonly string[], count: number, known: readonly string[], format: QuickFormat, rng: Rng = Math.random): QuickQuestion[] {
  if (items.length === 0 || count <= 0) return []
  const [own, ...others] = items
  if (others.length === 0) return [quickQuestion(own!, format, known, rng)]
  const order = Array.from({ length: count }, (_, i) => (i % 2 === 0 ? own! : others[Math.floor(i / 2) % others.length]!))
  return spreadOut(order, rng).map(id => quickQuestion(id, format, known, rng))
}

export const allLetterIds = letters.map(l => l.id)
