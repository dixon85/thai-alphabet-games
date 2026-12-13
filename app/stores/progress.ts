import { defineStore } from 'pinia'
import type { Attempt, GameId, LessonRecord, Mastery, PlacementResult, UnitResult } from '#shared/types/progress'
import { applyAnswer, placementMastery } from '#shared/utils/mastery'
import { lessonById } from '#content/curriculum'
import type { InputMethod } from '~/utils/inputMethod'
import { MAX_ATTEMPTS, validateSavedProgress } from '~/utils/progressFile'
import { debounce, loadStored, removeStored, saveStored, setAside } from '~/utils/storage'

/** A lesson left part-way, to resume at the same step. */
export interface OpenLesson { lessonId: string, step: number, at: number }
/** Set practice left part-way: the games finished so far keep their answers. */
export interface OpenPractice { unitId: string, game: number, attempts: Attempt[], at: number }

export interface ProgressData {
  /** Old single best per game (Stage 3 to 3.4). No longer read: bests are now kept per level. */
  freestyleBest?: Partial<Record<GameId, number>>
  /**
   * Best freestyle result per game and level, keyed "game:level" (level = difficulty; for Typing Dojo
   * "lesson/difficulty"): a score, or for Memory the fewest moves. Typing games add the input method,
   * "game:level:keys" or "game:level:screen", since tapping is much slower than typing.
   */
  bests: Record<string, number>
  attempts: Attempt[]
  /** Completed lessons by id ("set-1/ko_kai"). */
  lessons: Record<string, LessonRecord>
  /** Every set practice result; the best per unit counts, so repeating never lowers a grade. */
  results: UnitResult[]
  /** How well each letter and vowel is known (every answer, every context). */
  mastery: Record<string, Mastery>
  placement: PlacementResult | null
  /** The answer to "Can you already touch-type?" ('phone' = learns on a phone), or Keyboard basics skipped. */
  typing: 'yes' | 'no' | 'phone' | 'skipped' | null
  openLesson: OpenLesson | null
  openPractice: OpenPractice | null
  /** Weak items carried into a unit's set practice ("Next set with review"), by unit id. */
  carryOver: Record<string, string[]>
  /**
   * Epoch ms of the last change to what the progress file carries (not a lesson left part-way): tells whether
   * there is progress the last saved file doesn't have, and which copy is newer when a file is loaded.
   */
  updatedAt: number
}

const VERSION = 1

/** Games whose answers are key presses; they have their own weakest-letters drill (typingWeakest). */
export const TYPING_GAMES: readonly GameId[] = ['typing-dojo', 'letter-rain']

export const emptyProgress = (): ProgressData => ({
  bests: {}, attempts: [], lessons: {}, results: [], mastery: {}, placement: null, typing: null, openLesson: null, openPractice: null, carryOver: {}, updatedAt: 0,
})
const empty = emptyProgress

/** Games where a lower number is better. */
const LOWER_IS_BETTER: readonly GameId[] = ['memory']

export const useProgressStore = defineStore('progress', () => {
  const data = ref<ProgressData>(empty())
  const loaded = ref(false)
  /** Bumped on every load, so pages reading progress can tell the browser data has arrived. */
  const hydrated = ref(0)

  /** Stored progress goes through the same checks as a progress file; a damaged copy is set aside, not used. */
  function load() {
    const stored = loadStored<ProgressData>('progress', VERSION)
    const valid = stored ? validateSavedProgress(stored) : null
    if (stored && !valid) setAside('progress')
    // A lesson left part-way under a renamed id starts afresh: its steps may differ.
    const open = stored?.openLesson && lessonById.has(stored.openLesson.lessonId) ? stored.openLesson : null
    if (stored && valid) data.value = { ...empty(), ...valid, openLesson: open, openPractice: stored.openPractice ?? null }
    hydrated.value += 1
    loaded.value = true
  }

  const save = debounce(() => saveStored('progress', VERSION, data.value), 300)

  /** Saves a change to what the progress file carries. */
  function changed() {
    data.value.updatedAt = Date.now()
    save()
  }

  /** Save answers and update how well each item is known. Placement answers only set a starting point. */
  function recordAttempts(attempts: readonly Attempt[]) {
    if (attempts.length === 0) return
    const all = [...data.value.attempts, ...attempts]
    data.value.attempts = all.slice(-MAX_ATTEMPTS)
    const mastery = { ...data.value.mastery }
    for (const a of attempts) {
      // Typing a key shows where it is, not what the letter is called: typing games don't count here.
      if (TYPING_GAMES.includes(a.game)) continue
      if (a.context === 'placement') {
        if (a.correct && !mastery[a.itemId]) mastery[a.itemId] = placementMastery(a.at)
        continue
      }
      mastery[a.itemId] = applyAnswer(mastery[a.itemId], a.correct, a.at)
    }
    data.value.mastery = mastery
    changed()
  }

  /** A lesson finished. Keeps the best accuracy and the first completion date. */
  function completeLesson(lessonId: string, accuracy: number, newItemAccuracy: number, now = Date.now()) {
    const prev = data.value.lessons[lessonId]
    data.value.lessons = {
      ...data.value.lessons,
      [lessonId]: {
        accuracy: Math.max(prev?.accuracy ?? 0, accuracy),
        newItemAccuracy: Math.max(prev?.newItemAccuracy ?? 0, newItemAccuracy),
        firstAt: prev?.firstAt ?? now,
        at: now,
      },
    }
    if (data.value.openLesson?.lessonId === lessonId) data.value.openLesson = null
    changed()
  }

  function setOpenLesson(open: OpenLesson | null) {
    data.value.openLesson = open
    save()
  }

  function setOpenPractice(open: OpenPractice | null) {
    data.value.openPractice = open
    save()
  }

  function addResult(result: UnitResult, carry?: { unitId: string, items: string[] }) {
    data.value.results = [...data.value.results, result]
    // This unit's carried-over items have now been practised; the next unit may get new ones.
    const carryOver = Object.fromEntries(Object.entries(data.value.carryOver).filter(([id]) => id !== result.unitId))
    if (carry && carry.items.length) carryOver[carry.unitId] = carry.items
    data.value.carryOver = carryOver
    data.value.openPractice = null
    changed()
  }

  function setPlacement(placement: PlacementResult | null) {
    data.value.placement = placement
    changed()
  }

  function setTyping(answer: ProgressData['typing']) {
    data.value.typing = answer
    changed()
  }

  const key = (game: GameId, level: string, input?: InputMethod) => (input ? `${game}:${level}:${input}` : `${game}:${level}`)

  /** Returns true if the result is a new best for this game, level and (typing games) input method. */
  function recordFreestyle(game: GameId, level: string, result: number, input?: InputMethod): boolean {
    const k = key(game, level, input)
    const best = data.value.bests[k]
    const lower = LOWER_IS_BETTER.includes(game)
    const isBest = best === undefined || (lower ? result < best : result > best)
    if (isBest) {
      data.value.bests = { ...data.value.bests, [k]: result }
      changed()
    }
    return isBest
  }

  function bestFor(game: GameId, level: string, input?: InputMethod): number | undefined {
    return data.value.bests[key(game, level, input)]
  }

  /** The best at the hardest level played, from a list ordered hardest first. */
  function hardestBest(game: GameId, levelsHardestFirst: readonly string[], input?: InputMethod): { level: string, value: number } | null {
    for (const level of levelsHardestFirst) {
      const value = bestFor(game, level, input)
      if (value !== undefined) return { level, value }
    }
    return null
  }

  /** True if any best exists for this game whose level starts with `prefix` (e.g. a Typing Dojo lesson). */
  function hasBestFor(game: GameId, prefix: string): boolean {
    const start = `${game}:${prefix}`
    return Object.keys(data.value.bests).some(k => k.startsWith(start))
  }

  function reset() {
    data.value = empty()
    removeStored('progress')
  }

  /** Puts in progress combined with a progress file, or back as it was (Undo). Saved at once. */
  function replace(next: ProgressData) {
    data.value = next
    hydrated.value += 1
    save()
    save.flush()
  }

  return {
    data, loaded, hydrated, load, recordAttempts, recordFreestyle, bestFor, hardestBest, hasBestFor,
    completeLesson, setOpenLesson, setOpenPractice, addResult, setPlacement, setTyping, reset, replace, flush: save.flush,
  }
})
