import type { Attempt, AttemptContext, GameId } from '#shared/types/progress'
import type { WritableComputedRef } from 'vue'
import type { GameOptionValue } from '~/stores/settings'
import { newId } from '~/utils/id'
import type { InputMethod } from '~/utils/inputMethod'

/** Props every game accepts, so the same component runs on its own page and inside lessons. */
export interface GameProps {
  /** 'freestyle' shows the game's own options; 'lesson' is driven entirely by props. */
  mode?: 'freestyle' | 'lesson' | 'practice'
  /** Item ids to use (letters, vowels or syllables, depending on the game). */
  pool?: readonly string[]
  /** New items: asked first, then about half the time, never three times running. */
  focus?: readonly string[]
  /** Learned items the learner knows least well, asked more often among the rest. */
  weak?: readonly string[]
  /** Lessons and set practice: offer look-alike letters as wrong answers (set practice mixes them on purpose). */
  lookAlike?: boolean
  /** Number of questions or rounds. */
  count?: number
  unitId?: string | null
}

export interface GameOutcome {
  game: GameId
  correct: number
  total: number
  /** A game-specific headline number: score, moves, WPM. */
  score: number
  attempts: Attempt[]
}

/**
 * Records answers for a game. In freestyle it also saves attempts and the best score;
 * in lessons it only reports them, and the lesson decides what to keep.
 */
export function useGameSession(game: GameId, props: Readonly<GameProps>) {
  const progress = useProgressStore()
  const attempts = ref<Attempt[]>([])
  const correct = computed(() => attempts.value.filter(a => a.correct).length)
  const total = computed(() => attempts.value.length)

  const context = computed<AttemptContext>(() => (props.mode === 'lesson' ? 'lesson' : props.mode === 'practice' ? 'practice' : 'freestyle'))

  function record(itemId: string, isCorrect: boolean): Attempt {
    const attempt: Attempt = {
      id: newId(),
      itemId,
      game,
      context: context.value,
      unitId: props.unitId ?? null,
      correct: isCorrect,
      at: Date.now(),
    }
    attempts.value.push(attempt)
    return attempt
  }

  /**
   * Finish a round. Returns the outcome and whether it is a new freestyle best at this level.
   * `level` is the difficulty (Typing Dojo: "lesson/difficulty"); `input` keeps typing games' bests apart by
   * input method. With `eligible: false` (your own text, or typing below 90% accuracy) the round is saved
   * but can't set a best.
   */
  function finish(score: number, opts: { level?: string, eligible?: boolean, input?: InputMethod } = {}): { outcome: GameOutcome, isBest: boolean, best: number | undefined } {
    const outcome: GameOutcome = { game, correct: correct.value, total: total.value, score, attempts: [...attempts.value] }
    let isBest = false
    let best: number | undefined
    if (context.value === 'freestyle') {
      progress.recordAttempts(outcome.attempts)
      if (opts.level) {
        if (opts.eligible !== false) isBest = progress.recordFreestyle(game, opts.level, score, opts.input)
        best = progress.bestFor(game, opts.level, opts.input)
      }
    }
    return { outcome, isBest, best }
  }

  function reset() {
    attempts.value = []
  }

  return { attempts, correct, total, record, finish, reset, isFreestyle: computed(() => context.value === 'freestyle') }
}

/** Shows romanisation unless the learner switched it off. */
export function useRomanisation() {
  const settings = useSettingsStore()
  return computed(() => settings.settings.showRomanisation)
}

/** Run `fn` when Enter is pressed outside a text field (for "Next" and "Play again"). */
export function useEnterKey(fn: () => void, enabled: MaybeRefOrGetter<boolean>) {
  function onKey(e: KeyboardEvent) {
    if (e.key !== 'Enter' || !toValue(enabled)) return
    const target = e.target as HTMLElement | null
    if (target && (['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName) || target.tagName === 'BUTTON')) return
    e.preventDefault()
    fn()
  }
  onMounted(() => window.addEventListener('keydown', onKey))
  onBeforeUnmount(() => window.removeEventListener('keydown', onKey))
}

/**
 * A game option that is remembered between visits in freestyle (settings.gameOptions).
 * In lessons and practice the lesson decides, so the value starts from `initial` and isn't saved.
 * A stored value of the wrong type, or one no longer allowed, falls back to `initial`.
 */
export function useGameOption<T extends GameOptionValue>(
  game: GameId,
  key: string,
  initial: T,
  options: { remember: MaybeRefOrGetter<boolean>, allowed?: readonly T[] },
): WritableComputedRef<T> {
  const settings = useSettingsStore()
  const local = ref(initial) as Ref<T>
  return computed({
    get() {
      if (!toValue(options.remember)) return local.value
      const stored = settings.settings.gameOptions[game]?.[key]
      if (stored === undefined || typeof stored !== typeof initial) return initial
      if (options.allowed && !options.allowed.includes(stored as T)) return initial
      return stored as T
    },
    set(value: T) {
      if (toValue(options.remember)) settings.setGameOption(game, key, value)
      else local.value = value
    },
  })
}
