import { isCombining, isConsonant } from './thaiText'
import { pick, type Rng } from './random'

export interface DrillOptions {
  groups?: number
  minLength?: number
  maxLength?: number
  rng?: Rng
}

/**
 * Build a typing drill from a set of characters, as space-separated groups.
 * Combining marks are only placed straight after a consonant, so every group renders correctly;
 * that also means at most one mark per consonant.
 */
export function drill(chars: string, { groups = 9, minLength = 2, maxLength = 4, rng = Math.random }: DrillOptions = {}): string {
  const pool = [...new Set(chars)]
  if (pool.length === 0) return ''
  const consonants = pool.filter(isConsonant)
  const out: string[] = []

  for (let g = 0; g < groups; g++) {
    const len = minLength + Math.floor(rng() * (maxLength - minLength + 1))
    let group = ''
    for (let k = 0; k < len; k++) {
      const c = pick(pool, rng)
      if (isCombining(c) && !isConsonant(group.slice(-1))) {
        group += consonants.length ? pick(consonants, rng) : 'ก'
      }
      group += c
    }
    out.push(group)
  }
  return out.join(' ')
}
