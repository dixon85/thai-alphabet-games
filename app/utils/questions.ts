import type { Letter, Vowel } from '#shared/types/content'
import { letters, letterById, letterByChar, lookAlikeGroups, sameSoundIds } from '#content/letters'
import { vowels } from '#content/vowels'
import { pick, shuffle, type Rng } from './random'

/** A question: the target item and the option ids in display order (the target is among them). */
export interface Question {
  targetId: string
  optionIds: string[]
}

export interface PoolOptions {
  /** Item ids to ask about. */
  pool: readonly string[]
  /** New items (lesson mode): asked first, then about half the time. */
  focus?: readonly string[]
  /** Items the learner knows least well: asked more often among the rest. */
  weak?: readonly string[]
  count: number
  rng?: Rng
}

/** How much likelier a weak item is to be picked than another learned one. */
const WEAK_WEIGHT = 3

/**
 * Pick `count` targets from the pool (Stage 5.3.2: mixed, not runs of one letter; Stage 6.3: never the same
 * item twice running).
 * - With focus items (a lesson's new letter): the first question is a focus item, then a focus item is likely
 *   after any other (3 in 4), so it's asked a bit under half the time.
 * - The rest are the other items in the pool, weak ones three times as likely.
 * - No item comes twice running unless the pool has only one item. Straight after an answer, asking it again
 *   tests nothing: the answer is still in mind.
 * Every choice game (Sound Quiz, Listening Quiz, Vowel Match, Class Sort) picks its questions here.
 */
export function pickTargets({ pool, focus = [], weak = [], count, rng = Math.random }: PoolOptions): string[] {
  if (pool.length === 0) return []
  const focusPool = focus.filter(id => pool.includes(id))
  const rest = pool.filter(id => !focusPool.includes(id))
  const isFocus = (id: string | undefined) => !!id && focusPool.includes(id)
  const out: string[] = []
  for (let i = 0; i < count; i++) {
    const last = out.at(-1)
    const twoFocus = isFocus(last) && isFocus(out.at(-2))
    let useFocus = focusPool.length > 0 && (rest.length === 0 || i === 0 || (!twoFocus && rng() < (isFocus(last) ? 0.5 : 0.75)))
    const notLast = (ids: readonly string[]) => ids.filter(id => id !== last)
    let choices = notLast(useFocus ? focusPool : rest)
    if (!choices.length) {
      // Nothing new in that group (one new letter, just asked): take the other group, else the pool is one item.
      const other = notLast(useFocus ? rest : focusPool)
      if (other.length) {
        useFocus = !useFocus
        choices = other
      }
      else choices = useFocus ? focusPool : rest
    }
    const weighted = choices.flatMap(id => (!useFocus && weak.includes(id) ? Array.from({ length: WEAK_WEIGHT }, () => id) : [id]))
    out.push(pick(weighted, rng))
  }
  return out
}

export interface DistractorOptions {
  /** Ids learners already know; distractors come from here first. */
  known?: readonly string[]
  lookAlike?: boolean
  /** Never offer letters that sound the same as the target (Listening Quiz). */
  excludeSameSound?: boolean
  includeObsolete?: boolean
  count?: number
  rng?: Rng
}

/** Wrong answers for a letter question. */
export function letterDistractors(target: Letter, opts: DistractorOptions = {}): string[] {
  const { known = [], lookAlike = false, excludeSameSound = false, includeObsolete = false, count = 3, rng = Math.random } = opts
  const banned = new Set<string>([target.id, ...(excludeSameSound ? sameSoundIds(target) : [])])
  const allowed = (l: Letter) => !banned.has(l.id) && (includeObsolete || !l.obsolete)
  const out: string[] = []
  const add = (ids: readonly string[]) => {
    for (const id of shuffle(ids, rng)) {
      if (out.length >= count) return
      const l = letterById.get(id)
      if (l && allowed(l) && !out.includes(id)) out.push(id)
    }
  }

  if (lookAlike) {
    const similar = lookAlikeGroups
      .filter(g => g.includes(target.char))
      .flatMap(g => g.map(ch => letterByChar.get(ch)?.id).filter((id): id is string => !!id))
    add(similar)
  }
  add(known)
  add(letters.map(l => l.id))
  return out
}

export function letterQuestions(opts: PoolOptions & Omit<DistractorOptions, 'count'> & { options?: number }): Question[] {
  const rng = opts.rng ?? Math.random
  const { lookAlike, excludeSameSound, includeObsolete } = opts
  return pickTargets(opts).map((targetId) => {
    const target = letterById.get(targetId)!
    const distractors = letterDistractors(target, {
      known: opts.known ?? opts.pool,
      lookAlike,
      excludeSameSound,
      includeObsolete,
      count: (opts.options ?? 4) - 1,
      rng,
    })
    const optionIds = shuffle([targetId, ...distractors], rng)
    return { targetId, optionIds }
  })
}

/** Vowels the Vowel Match game can show on a consonant (ฤ and ฤๅ are letters in their own right). */
export const matchableVowels: readonly Vowel[] = vowels.filter(v => v.position.length > 0)

/** The vowel written on ก instead of the placeholder อ: อา → กา, เออ → เกอ. */
export function vowelOnConsonant(v: Vowel, consonant = 'ก'): string {
  return v.form.replace('อ', consonant)
}

export const vowelLabel = (v: Vowel) => `${v.roman}|${v.length}`

/**
 * Vowel questions. Options never repeat the same sound and length (ใ and ไ both read "ai, short").
 * `choices` sets how many answers; `partner` always offers the vowel's short/long partner as a wrong answer.
 */
export function vowelQuestions(opts: PoolOptions & { choices?: number, partner?: boolean }): Question[] {
  const rng = opts.rng ?? Math.random
  const choices = opts.choices ?? 4
  const byId = new Map(matchableVowels.map(v => [v.id, v]))
  const pool = opts.pool.filter(id => byId.has(id))
  return pickTargets({ ...opts, pool }).map((targetId) => {
    const target = byId.get(targetId)!
    const options = [target]
    const partner = opts.partner && target.pairId ? byId.get(target.pairId) : undefined
    const candidates = [...(partner ? [partner] : []), ...shuffle([...pool.map(id => byId.get(id)!), ...matchableVowels], rng)]
    for (const v of candidates) {
      if (options.length >= choices) break
      if (!options.some(o => vowelLabel(o) === vowelLabel(v))) options.push(v)
    }
    return { targetId, optionIds: shuffle(options.map(o => o.id), rng) }
  })
}

/** Consonants Vowel Match's Expert level writes vowels on: common, with a plain initial sound. */
export const VOWEL_CARRIERS = ['ก', 'ข', 'ค', 'ง', 'จ', 'ช', 'ด', 'ต', 'ท', 'น', 'บ', 'ป', 'พ', 'ม', 'ร', 'ล', 'ส'] as const

export interface MemoryCard {
  key: string
  letterId: string
  face: 'glyph' | 'picture'
}

/** A Memory board: each letter appears once as its glyph and once as its picture word. */
export function memoryBoard(pool: readonly string[], pairs: number, rng: Rng = Math.random): MemoryCard[] {
  const chosen = shuffle(pool, rng).slice(0, pairs)
  return shuffle(chosen.flatMap(letterId => [
    { key: `${letterId}-glyph`, letterId, face: 'glyph' as const },
    { key: `${letterId}-picture`, letterId, face: 'picture' as const },
  ]), rng)
}
