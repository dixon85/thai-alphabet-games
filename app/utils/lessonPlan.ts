import type { LessonRef, Unit } from '#shared/types/content'
import type { GameId, LessonRecord, Mastery, PlacementResult, UnitResult } from '#shared/types/progress'
import { allLessons, isGradedUnit, itemsBefore, lessonsOf, toneRulesBefore, unitById, units } from '#content/curriculum'
import { letterById, letterByChar, lookAlikeGroups } from '#content/letters'
import { vowelById } from '#content/vowels'
import { syllables } from '#content/syllables'
import { words } from '#content/words'
import { needScore } from '#shared/utils/mastery'
import { drill } from './drills'
import type { TypingHelp, TypingPart } from './typing'
import { noRepeats, poolsFrom, syllableGroup } from './syllableDrill'
import { keyForChar } from './kedmanee'
import { matchableVowels } from './questions'
import { shuffle, type Rng } from './random'

// --- Look-alikes --------------------------------------------------------------------------------------

/** Letters that look like this one (from the shared look-alike groups); for a vowel, its short/long partner. */
export function lookAlikesOf(itemId: string): string[] {
  const vowel = vowelById.get(itemId)
  if (vowel) return vowel.pairId ? [vowel.pairId] : []
  const letter = letterById.get(itemId)
  if (!letter) return []
  const ids = lookAlikeGroups
    .filter(g => g.includes(letter.char))
    .flatMap(g => g.map(ch => letterByChar.get(ch)?.id).filter((id): id is string => !!id && id !== itemId))
  return [...new Set(ids)]
}

// --- What has been learned ----------------------------------------------------------------------------

/**
 * Letters and vowels the learner has actually learned: those of completed lessons, plus those of units the
 * placement check marked as known. Only these are reviewed (warm-up, Practise my weakest, weak dots), so
 * a letter met only in a typing drill or a later set's preview is never "reviewed" before it is taught.
 */
export function learnedItems(lessons: Readonly<Record<string, LessonRecord>>, placement: PlacementResult | null): Set<string> {
  const out = new Set<string>()
  for (const lesson of allLessons) {
    if ((lesson.kind === 'letter' || lesson.kind === 'vowel') && lessons[lesson.id]) out.add(lesson.item)
  }
  for (const id of placement?.knownUnitIds ?? []) {
    const unit = unitById.get(id)
    unit?.letters.forEach(l => out.add(l))
    unit?.vowels.forEach(v => out.add(v))
  }
  return out
}

// --- Warm-up -------------------------------------------------------------------------------------------

/** Items of the lessons just before this one (the last three), which the warm-up favours. */
export function recentItems(lessonId: string, howMany = 3): string[] {
  const index = allLessons.findIndex(l => l.id === lessonId)
  return allLessons
    .slice(Math.max(0, index - 12), Math.max(0, index))
    .filter(l => l.kind === 'letter' || l.kind === 'vowel')
    .slice(-howMany)
    .map(l => l.item)
}

/**
 * About five items to warm up with before a lesson: what's due or weak, favouring the last few lessons,
 * plus a learned look-alike of the new item so the two are told apart from the start. Only items already
 * learned (earlier in the path and actually completed, or known from the placement check); nothing at all
 * before the first lesson with letters.
 */
export function warmupItems(lesson: LessonRef, mastery: Readonly<Record<string, Mastery>>, now: number, count = 5, rng: Rng = Math.random, learned?: ReadonlySet<string>): string[] {
  const before = itemsBefore(lesson.id)
  const taught = [...before.letters, ...before.vowels].filter(id => !learned || learned.has(id))
  if (taught.length === 0) return []
  const recent = new Set(recentItems(lesson.id))
  const picks: string[] = []
  const alike = lookAlikesOf(lesson.item).find(id => taught.includes(id))
  if (alike) picks.push(alike)
  const ranked = shuffle(taught, rng) // ties break randomly
    .sort((a, b) => (needScore(mastery[b], now) + (recent.has(b) ? 0.5 : 0)) - (needScore(mastery[a], now) + (recent.has(a) ? 0.5 : 0)))
  for (const id of ranked) {
    if (picks.length >= count) break
    if (!picks.includes(id)) picks.push(id)
  }
  return shuffle(picks, rng)
}

// --- Lesson steps --------------------------------------------------------------------------------------

export type LessonStep
  = | { kind: 'warmup', items: string[] }
    | { kind: 'card' }
    | { kind: 'slides' }
    | { kind: 'intro' }
    | { kind: 'game', game: GameId, props: Record<string, unknown> }
    | { kind: 'quiz', format: 'shortLong' | 'finalSound', items: string[], count: number }
    | { kind: 'findKey', chars: string[] }
    | { kind: 'typing', text: TypingPart[] }
    | { kind: 'complete' }

export interface StepContext {
  mastery: Readonly<Record<string, Mastery>>
  /** Learned items (see learnedItems); when given, earlier items not yet learned are left out of the games. */
  learned?: ReadonlySet<string>
  now: number
  /** The Listening Quiz is on in settings and this device can play the sounds. */
  listening: boolean
  rng?: Rng
}

/** Syllable ids for the Tone Calculator: only rules taught so far, only letters taught so far. */
export function syllablePool(letterIds: readonly string[], level: 0 | 1 | 2 | 3): string[] {
  if (level === 0) return []
  return syllables.filter(s => s.level <= level && letterIds.includes(s.letterId)).map(s => s.id)
}

/** The keys a vowel needs: its form without the placeholder อ (เอีย → เ ี ย). */
export function vowelChars(vowelId: string): string[] {
  const v = vowelById.get(vowelId)
  if (!v) return []
  return [...new Set([...v.form.replace(/อ/u, '')])].filter(c => keyForChar(c))
}

/** A question count, or 1 when the pool is a single item: asking it again straight away tests nothing. */
export const onceIfAlone = (pool: readonly string[], count: number) => (pool.length === 1 ? 1 : count)

const CONCEPTS_WITHOUT_GAME: readonly string[] = ['live_dead', 'hidden_vowels']

export function lessonSteps(lesson: LessonRef, ctx: StepContext): LessonStep[] {
  const rng = ctx.rng ?? Math.random
  const unit = unitById.get(lesson.unitId)!
  const all = itemsBefore(lesson.id)
  const known = (id: string) => !ctx.learned || ctx.learned.has(id)
  const before = { letters: all.letters.filter(known), vowels: all.vowels.filter(known) }
  const steps: LessonStep[] = []
  const warm = warmupItems(lesson, ctx.mastery, ctx.now, 5, rng, ctx.learned)
  const warmup = () => {
    if (warm.length) steps.push({ kind: 'warmup', items: warm })
  }

  if (lesson.kind === 'intro') {
    steps.push({ kind: 'intro' })
  }
  else if (lesson.kind === 'keyboard') {
    steps.push({ kind: 'slides' })
    steps.push({ kind: 'typing', text: keyboardDrill(lesson.item, rng) })
  }
  else if (lesson.kind === 'concept') {
    warmup()
    steps.push({ kind: 'slides' })
    if (lesson.item === 'final_sounds') {
      // Only with letters to ask about (Stage 6.4.4: opened before any were learned, an empty quiz ended at once,
      // after a last slide that had said Practise it).
      const finals = before.letters.filter(id => letterById.get(id)?.final)
      if (finals.length) steps.push({ kind: 'quiz', format: 'finalSound', items: finals, count: 6 })
    }
    // Live and dead, and hidden vowels, teach no tone rule of their own: their slides' questions are the practice.
    else if (!CONCEPTS_WITHOUT_GAME.includes(lesson.item)) {
      const level = unit.toneRules as 1 | 2 | 3
      const pool = syllablePool(before.letters, level)
      if (pool.length >= 2) steps.push({ kind: 'game', game: 'tone-calculator', props: { pool, count: 4, level } })
    }
  }
  else if (lesson.kind === 'letter') {
    warmup()
    steps.push({ kind: 'card' })
    const pool = [...before.letters, lesson.item]
    const focus = [lesson.item]
    const weak = weakFirst(before.letters, ctx.mastery, ctx.now)
    // Fewer questions while there are few letters to mix in (3 in the first lesson, up to 5 and 6). The Sound
    // Quiz alternates letter → name with picture → letter, so even the first lesson's three are different
    // questions. With nothing to mix in, the Listening Quiz and Class Sort ask the letter once: more would only
    // repeat the same question (Stage 6.3: no question twice running).
    const quizCount = Math.min(5, 2 + pool.length)
    const sortCount = onceIfAlone(pool, Math.min(6, 2 + pool.length))
    steps.push({ kind: 'game', game: 'sound-quiz', props: { pool, focus, weak, count: quizCount, direction: 'mixed' } })
    if (ctx.listening) steps.push({ kind: 'game', game: 'listening-quiz', props: { pool, focus, weak, count: onceIfAlone(pool, quizCount) } })
    steps.push({ kind: 'game', game: 'class-sort', props: { pool, focus, weak, count: sortCount } })
    const level = toneRulesBefore(lesson.unitId)
    const tonePool = syllablePool(pool, level)
    if (level > 0 && tonePool.length >= 2) steps.push({ kind: 'game', game: 'tone-calculator', props: { pool: tonePool, count: 4, level } })
    steps.push({ kind: 'findKey', chars: [letterById.get(lesson.item)!.char] })
  }
  else {
    warmup()
    steps.push({ kind: 'card' })
    const taughtVowels = [...before.vowels, lesson.item]
    if (matchableVowels.some(v => v.id === lesson.item)) {
      const pool = taughtVowels.filter(id => matchableVowels.some(v => v.id === id))
      steps.push({ kind: 'game', game: 'vowel-match', props: { pool, focus: [lesson.item], weak: weakFirst(before.vowels, ctx.mastery, ctx.now), count: onceIfAlone(pool, Math.min(5, 2 + pool.length)) } })
    }
    const vowel = vowelById.get(lesson.item)!
    if (vowel.pairId) steps.push({ kind: 'quiz', format: 'shortLong', items: [lesson.item, ...taughtVowels.filter(id => id !== lesson.item)], count: 4 })
    const chars = vowelChars(lesson.item)
    if (chars.length) steps.push({ kind: 'findKey', chars })
  }
  steps.push({ kind: 'complete' })
  return steps
}

/** The three learned items needing practice most (lowest strength, most overdue), mixed in more often. */
export function weakFirst(ids: readonly string[], mastery: Readonly<Record<string, Mastery>> | undefined, now: number): string[] {
  if (!mastery) return []
  return [...ids].filter(id => mastery[id]).sort((a, b) => needScore(mastery[b], now) - needScore(mastery[a], now)).slice(0, 3)
}

// --- Typing drills -------------------------------------------------------------------------------------

const HOME_ROW = 'ฟหกดเ้่าสวง'
const TOP_ROW = 'ๆไำพะัีรนยบล'

/** Characters the learner has been taught before a lesson (consonants and vowel marks), plus tone marks taught. */
export function typedCharsBefore(lessonId: string): string[] {
  const before = itemsBefore(lessonId)
  const lesson = allLessons.find(l => l.id === lessonId)
  const chars = new Set<string>()
  for (const id of before.letters) chars.add(letterById.get(id)!.char)
  for (const id of before.vowels) for (const c of vowelChars(id)) chars.add(c)
  const level = lesson ? toneRulesBefore(lesson.unitId) : 0
  if (level >= 2) ['่', '้'].forEach(c => chars.add(c))
  if (level >= 3) ['๊', '๋'].forEach(c => chars.add(c))
  return [...chars]
}

/** Words made only of characters the learner can already type. */
export function typeableWords(chars: readonly string[]): string[] {
  const set = new Set(chars)
  return words.filter(w => [...w.thai].every(c => set.has(c))).map(w => w.thai)
}

/**
 * "Find the key": the new key on its own, then mixed with home-row keys and keys learned before (key
 * practice: each key's name is said), then up to three real words using only learned letters (said whole).
 */
export function findKeyDrill(newChars: readonly string[], lessonId: string, rng: Rng = Math.random, weak: readonly string[] = []): TypingPart[] {
  const known = typedCharsBefore(lessonId)
  const others = mixWith(newChars, known, weak)
  const stages: TypingHelp[] = ['easy', 'medium', 'hard']
  let previous: string | undefined
  const parts: TypingPart[] = stages.map((stage, i) => {
    const text = stageText(newChars, others, i === 0, rng, previous)
    previous = text.split(' ').at(-1)
    return { text, say: 'keys' as const, help: stage }
  })
  // Two real words to finish, on your own: the new key in use.
  const wordList = shuffle(typeableWords([...known, ...newChars]).filter(w => newChars.some(c => w.includes(c))), rng).slice(0, 2)
  if (wordList.length) parts.push({ text: wordList.join(' '), say: 'words', help: 'hard' })
  return parts
}

/** How many times a lesson's own character comes up in each stage (two each when a vowel has several). */
const TARGETS_PER_STAGE = 3

/**
 * The characters to mix in with a lesson's new one: weak keys first (from typing answers), then the most
 * recently learned, then the home row, without the new characters themselves.
 */
export function mixWith(newChars: readonly string[], known: readonly string[], weak: readonly string[] = []): string[] {
  const pool = [...weak, ...[...known].reverse(), ...HOME_ROW].filter(c => !newChars.includes(c) && keyForChar(c))
  return [...new Set(pool)].slice(0, 8)
}

/**
 * One stage of a lesson's typing (Stage 5.3.4): groups of 2–4 keys in syllable shapes (utils/syllableDrill.ts),
 * a group with the new key, then one of other known keys (the weakest most often), and so on, so the new key
 * comes up three times (twice each for a vowel typed with several keys) and never twice running, even across
 * a space. The first stage starts with the new key; later ones with a known group. `after` is the last key of
 * the stage before.
 */
export function stageText(newChars: readonly string[], others: readonly string[], startWithNew: boolean, rng: Rng = Math.random, after?: string): string {
  const count = newChars.length === 1 ? TARGETS_PER_STAGE : newChars.length * 2
  const targets = Array.from({ length: count }, (_, i) => newChars[i % newChars.length]!)
  const pools = poolsFrom(others.length ? others : HOME_ROW.split('').filter(c => !newChars.includes(c)))
  let text = ''
  for (let tries = 0; tries < 30; tries++) {
    const groups: string[] = []
    let last = after ? [...after].at(-1) : undefined
    const add = (key: string | null) => {
      const g = syllableGroup(key, pools, rng, last)
      groups.push(g)
      last = [...g].at(-1)
    }
    for (const target of targets) {
      if (startWithNew) {
        add(target)
        add(null)
      }
      else {
        add(null)
        add(target)
      }
    }
    text = groups.join(' ')
    if (noRepeats(`${after ?? ''}${text}`)) break
  }
  return text
}

/** Keyboard basics drills: home row in finger order, reach-and-return, then home-row words. */
export function keyboardDrill(step: string, rng: Rng = Math.random): TypingPart[] {
  if (step === 'home-position') return [{ text: 'ฟ ห ก ด ่ า ส ว ฟหกด ่าสว ดกหฟ วสา่ ' + drill('ฟหกด่าสว', { groups: 4, rng }), say: 'keys' }]
  if (step === 'reach') return [{ text: drill(HOME_ROW + TOP_ROW, { groups: 8, rng }), say: 'keys' }]
  const homeWords = typeableWords([...HOME_ROW, ...TOP_ROW])
  return [
    { text: shuffle(homeWords, rng).slice(0, 6).join(' '), say: 'words' },
    { text: drill(HOME_ROW, { groups: 3, rng }), say: 'keys' },
  ]
}

// --- Placement -----------------------------------------------------------------------------------------

export interface PlacementQuestion {
  unitId: string
  itemId: string
  format: 'letterName' | 'nameLetter' | 'letterClass' | 'vowelSound'
}

/** Units the placement check covers, in order: every letter set and vowel set. */
export const placementUnits: readonly Unit[] = units.filter(isGradedUnit)

/**
 * Five questions per letter set: two letter names (one each way), one letter's class (tone rules depend on
 * it, so someone who reads the letters but doesn't know their classes isn't placed past the sets that teach
 * them) and two vowels. Four vowels in a vowel set.
 */
export function placementQuestions(unit: Unit, rng: Rng = Math.random): PlacementQuestion[] {
  const formats = ['letterName', 'nameLetter', 'letterClass'] as const
  const letterQs = shuffle(unit.letters, rng).slice(0, 3).map((itemId, i): PlacementQuestion => ({ unitId: unit.id, itemId, format: formats[i]! }))
  const vowelCount = unit.kind === 'vowelSet' ? 4 : 2
  const vowelQs = shuffle(unit.vowels, rng).slice(0, vowelCount).map((itemId): PlacementQuestion => ({ unitId: unit.id, itemId, format: 'vowelSound' }))
  return shuffle([...letterQs, ...vowelQs], rng)
}

/** A unit passes the check at 70% or more (4 of 5, 3 of 4). */
export const PASS = 0.7

/**
 * Where to start, from the units checked so far (in order) and which passed. The start is the first unit that
 * failed, but never past a concept lesson that hasn't been done: a few letter questions can't test tone rules.
 */
export function placementResult(passed: ReadonlyMap<string, boolean>, lessonsDone: ReadonlySet<string>, now: number): PlacementResult {
  const knownUnitIds = [...passed].filter(([, ok]) => ok).map(([id]) => id)
  const firstFailed = placementUnits.find(u => passed.get(u.id) !== true)
  let start: Unit | undefined
  for (const unit of units) {
    if (unit.kind === 'keyboard' || unit.kind === 'intro') continue
    if (unit.kind === 'concept' && !lessonsOf(unit).every(l => lessonsDone.has(l.id))) {
      start = unit
      break
    }
    if (unit.id === firstFailed?.id) {
      start = unit
      break
    }
  }
  return { at: now, startUnitId: (start ?? units[units.length - 1]!).id, knownUnitIds }
}

// --- Where the learner is ------------------------------------------------------------------------------

export interface PathState {
  lessons: Readonly<Record<string, LessonRecord>>
  results: readonly UnitResult[]
  placement: PlacementResult | null
  /** True: skip Keyboard basics in "what's next" (touch-typist, phone, or skipped). */
  skipKeyboard: boolean
}

export type UnitStatus = 'notStarted' | 'inProgress' | 'practice' | 'done' | 'checked'

export const bestResult = (results: readonly UnitResult[], unitId: string): UnitResult | undefined =>
  results.filter(r => r.unitId === unitId).reduce<UnitResult | undefined>((best, r) => (!best || r.accuracy > best.accuracy ? r : best), undefined)

export function unitStatus(unit: Unit, s: PathState): UnitStatus {
  const lessons = lessonsOf(unit)
  const done = lessons.filter(l => s.lessons[l.id]).length
  if (isGradedUnit(unit) && bestResult(s.results, unit.id)) return 'done'
  if (!isGradedUnit(unit) && done === lessons.length) return 'done'
  if (done === lessons.length) return 'practice'
  if (done > 0) return 'inProgress'
  if (s.placement?.knownUnitIds.includes(unit.id)) return 'checked'
  return 'notStarted'
}

export type NextStep = { kind: 'lesson', lesson: LessonRef } | { kind: 'practice', unitId: string }

/**
 * The lessons whose cards come with tips (the card tours): the first letter lesson and the first vowel lesson
 * from where the learner starts, set 1 or the set the placement check chose. While the tips are off, these cards
 * say so, with the way back (Stage 6.4.2).
 */
export function tipCardLessons(startUnitId: string | undefined): string[] {
  const from = Math.max(0, units.findIndex(u => u.id === (startUnitId ?? 'set-1')))
  const lessons = units.slice(from).flatMap(lessonsOf)
  return (['letter', 'vowel'] as const).flatMap(kind => lessons.find(l => l.kind === kind)?.id ?? [])
}

/** Any lesson done beyond the introduction and Keyboard basics. */
const startedLetters = (lessons: Readonly<Record<string, LessonRecord>>) =>
  Object.keys(lessons).some(id => !id.startsWith('intro/') && !id.startsWith('keyboard/'))

/**
 * The step the path recommends next: the first unfinished unit (after the placement start, skipping units
 * checked as known and, when asked, Keyboard basics), then its first unfinished lesson, or its set practice.
 */
export function nextStep(s: PathState): NextStep | null {
  const startIndex = s.placement ? units.findIndex(u => u.id === s.placement!.startUnitId) : 0
  for (const [i, unit] of units.entries()) {
    if (unit.kind === 'keyboard' && s.skipKeyboard) continue
    // The introduction is for a new learner: not recommended after the placement check or once lessons with
    // letters have begun (a learner who started before Stage 6.4 can still open it from the path).
    if (unit.kind === 'intro' && (s.placement || startedLetters(s.lessons))) continue
    if (unit.kind !== 'keyboard' && unit.kind !== 'intro' && i < startIndex) continue
    const status = unitStatus(unit, s)
    if (status === 'done' || status === 'checked') continue
    if (status === 'practice') return { kind: 'practice', unitId: unit.id }
    const lesson = lessonsOf(unit).find(l => !s.lessons[l.id])
    if (lesson) return { kind: 'lesson', lesson }
  }
  return null
}

/**
 * A set's lessons were all finished today and its set practice isn't done yet (Stage 6.3: "a good place to
 * stop"). New letters settle with sleep, and a first test after a gap shows what has really stuck, so set
 * practice is suggested for the next day. Only a suggestion: it can still be done straight away.
 */
export function finishedSetToday(unit: Unit, lessons: Readonly<Record<string, LessonRecord>>, results: readonly UnitResult[], now: number): boolean {
  if (!isGradedUnit(unit) || bestResult(results, unit.id)) return false
  const records = lessonsOf(unit).map(l => lessons[l.id])
  if (records.some(r => !r)) return false
  const midnight = new Date(now)
  midnight.setHours(0, 0, 0, 0)
  return Math.max(...records.map(r => r!.at)) >= midnight.getTime()
}

// --- Set practice --------------------------------------------------------------------------------------

export interface PracticeGame { game: GameId, props: Record<string, unknown> }

/**
 * Every game once on the set's items (plus weak items carried over from the last set), each graded item at
 * least three times per graded game, look-alikes offered as wrong answers. Memory and Letter Rain round it
 * off ungraded.
 */
export function practiceGames(unit: Unit, carry: readonly string[], listening: boolean, rng: Rng = Math.random): PracticeGame[] {
  const letterIds = [...unit.letters, ...carry.filter(id => letterById.has(id) && !unit.letters.includes(id))]
  const vowelIds = [...unit.vowels, ...carry.filter(id => vowelById.has(id) && !unit.vowels.includes(id))]
  const taught = itemsBefore(lessonsOf(unit).at(-1)?.id ?? '')
  const allLetters = [...new Set([...taught.letters, ...unit.letters])]
  const out: PracticeGame[] = []
  if (letterIds.length) {
    const count = letterIds.length * 3
    out.push({ game: 'sound-quiz', props: { pool: letterIds, count, lookAlike: true } })
    if (listening) out.push({ game: 'listening-quiz', props: { pool: letterIds, count, lookAlike: true } })
    out.push({ game: 'class-sort', props: { pool: letterIds, count } })
  }
  const level = unit.toneRules
  const tonePool = syllablePool(allLetters, level).filter(id => syllables.some(s => s.id === id && letterIds.includes(s.letterId)))
  if (level > 0 && tonePool.length >= 2) out.push({ game: 'tone-calculator', props: { pool: tonePool, count: Math.max(4, tonePool.length), level } })
  const matchable = vowelIds.filter(id => matchableVowels.some(v => v.id === id))
  if (matchable.length) out.push({ game: 'vowel-match', props: { pool: matchable, count: Math.max(6, matchable.length * 3) } })
  const chars = [...letterIds.map(id => letterById.get(id)!.char), ...vowelIds.flatMap(vowelChars)]
  if (chars.length) out.push({ game: 'typing-dojo', props: { text: practiceTypingText(chars, rng), fullNames: unit.letters } })
  if (letterIds.length >= 3) {
    out.push({ game: 'memory', props: { pool: letterIds, pairs: 6 } })
    out.push({ game: 'letter-rain', props: { pool: letterIds, count: 15 } })
  }
  return out
}

/**
 * Set practice's typing: on your own throughout (each lesson already ended that way), every key of the set
 * twice, each in a group of 2–4 keys shaped like a syllable around the set's own letters, shuffled so no key
 * comes twice running. Each name is said before its key, as in lessons.
 */
export function practiceTypingText(chars: readonly string[], rng: Rng = Math.random): TypingPart[] {
  const unique = [...new Set(chars)]
  const pools = poolsFrom([...unique, ...HOME_ROW])
  let text = ''
  for (let tries = 0; tries < 30; tries++) {
    const order = shuffle([...unique, ...unique], rng)
    const groups: string[] = []
    let last: string | undefined
    for (const key of order) {
      const g = syllableGroup(key, pools, rng, last)
      groups.push(g)
      last = [...g].at(-1)
    }
    text = groups.join(' ')
    if (noRepeats(text)) break
  }
  return [{ text, say: 'keys', help: 'hard' }]
}

/** Items for "Next set with review": those under 70% in this result, weakest first, at most four. */
export function carryOverItems(result: UnitResult): string[] {
  return [...result.items].filter(i => i.accuracy < 0.7 && (letterById.has(i.itemId) || vowelById.has(i.itemId)))
    .sort((a, b) => a.accuracy - b.accuracy).slice(0, 4).map(i => i.itemId)
}

/** The next unit with set practice after this one (where carried-over items go). */
export function nextGradedUnit(unitId: string): Unit | undefined {
  const index = units.findIndex(u => u.id === unitId)
  return units.slice(index + 1).find(isGradedUnit)
}

/**
 * Where a lesson left part-way resumes, or null to start afresh. A place at the Lesson complete step (or past
 * the end) is nothing to resume: the lesson was finished, and that screen's score only exists straight after
 * the last step. × on the complete screen saved such places before Stage 5.3.2.
 */
export function resumeStep(steps: readonly { kind: string }[], open: { lessonId: string, step: number } | null, lessonId: string): number | null {
  if (open?.lessonId !== lessonId) return null
  const step = steps[open.step]
  return step && step.kind !== 'complete' ? open.step : null
}
