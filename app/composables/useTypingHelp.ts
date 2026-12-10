import type { Ref } from 'vue'
import type { Level } from '~/utils/difficulty'
import type { GamePhase } from '~/utils/gameFrame'
import type { TypingState } from '~/utils/typing'

/** How long a pause on one key before Medium (Keyboard only) shows it. */
export const HESITATION_MS = 2000
/** Misses of the lesson's own key in the On your own stage before its next appearance gets Guided help again. */
export const FALLBACK_MISSES = 2

export interface TypingHelpOptions {
  /** The help the text asks for here (lesson stage, or freestyle's difficulty). */
  baseLevel: Ref<Level>
  /**
   * Lessons and set practice (Stage 5.3.4): every key shown comes with its finger, and a mistake in On your own
   * brings the keyboard and the finger back. Freestyle keeps its four difficulty levels as they are.
   */
  guided: boolean
  onScreen: Ref<boolean>
  state: Ref<TypingState>
  phase: Ref<GamePhase>
  /** The lesson's own characters, for the adaptive fallback. */
  focusChars: () => readonly string[]
}

/**
 * What help Typing Dojo shows for the next key. The rule in lessons: never a key without its finger, because a
 * key pressed with the wrong finger is the habit that is hardest to undo, and the app can't see fingers.
 * - Easy (Guided): key marked and named, its finger lit on the hands, the keyboard coloured by finger.
 * - Medium (Keyboard only): the keyboard coloured by finger and the hands as a key to the colours; after a
 *   2-second pause the key is marked and its finger lit together.
 * - Hard (On your own): no keyboard on a computer. After a mistake (lessons): the keyboard comes back with the
 *   key marked and its finger lit, until the right key is pressed. If the lesson's own key is missed twice, its
 *   next appearances get Guided help again.
 * - Expert: no help (freestyle).
 */
export function useTypingHelp(o: TypingHelpOptions) {
  const nextChar = computed(() => o.state.value.text[o.state.value.pos] ?? null)

  // Adaptive fallback: a struggling learner gets support back rather than being left guessing.
  const focusMisses = ref(0)
  watch(() => o.state.value.text, () => (focusMisses.value = 0))
  const level = computed<Level>(() => {
    const base = o.baseLevel.value
    const next = nextChar.value
    if (o.guided && base === 'hard' && focusMisses.value >= FALLBACK_MISSES && next && o.focusChars().includes(next)) return 'easy'
    return base
  })

  // Medium: help after a pause on one key.
  const hesitated = ref(false)
  let hesitationTimer: ReturnType<typeof setTimeout> | undefined
  watch(() => [o.state.value.pos, o.state.value.text, o.phase.value] as const, () => {
    hesitated.value = false
    clearTimeout(hesitationTimer)
    if (level.value === 'medium' && o.phase.value === 'playing') hesitationTimer = setTimeout(() => (hesitated.value = true), HESITATION_MS)
  })

  // Hard: help after a mistake, until the right key is pressed (freestyle, tapping: the key flashes briefly).
  const mistakeHelp = ref(false)
  const mistakeFlash = ref(false)
  /** A wrong key in lessons: the home-row reminder shows until the next right one. */
  const missed = ref(false)
  let flashTimer: ReturnType<typeof setTimeout> | undefined
  function onWrong() {
    if (o.guided) missed.value = true
    if (level.value !== 'hard') return
    const next = nextChar.value
    if (o.guided && next && o.focusChars().includes(next)) focusMisses.value += 1
    mistakeHelp.value = true
    mistakeFlash.value = true
    clearTimeout(flashTimer)
    flashTimer = setTimeout(() => (mistakeFlash.value = false), 1200)
  }
  watch(() => o.state.value.pos, () => {
    mistakeHelp.value = false
    mistakeFlash.value = false
    missed.value = false
  })
  function reset() {
    mistakeHelp.value = false
    mistakeFlash.value = false
    missed.value = false
    focusMisses.value = 0
  }
  onBeforeUnmount(() => {
    clearTimeout(hesitationTimer)
    clearTimeout(flashTimer)
  })

  const afterMistake = computed(() => o.guided && level.value === 'hard' && mistakeHelp.value)

  /** The on-screen keyboard: always when tapping; on a keyboard on Easy and Medium, and after a mistake in lessons. */
  const showKeyboard = computed(() => o.onScreen.value || level.value === 'easy' || level.value === 'medium' || afterMistake.value)
  const lightKey = computed(() => {
    switch (level.value) {
      case 'easy': return true
      case 'medium': return hesitated.value
      case 'hard': return afterMistake.value || (o.onScreen.value && mistakeFlash.value)
      default: return false
    }
  })
  /** The help line ("Next: ก, press D"). */
  const showHint = computed(() => {
    switch (level.value) {
      case 'easy': return true
      case 'medium': return hesitated.value
      case 'hard': return mistakeHelp.value
      default: return false
    }
  })
  /**
   * Keys coloured by finger (a physical keyboard only: a thumb tapping a phone needs no finger guide): Easy, and in
   * lessons whenever the keyboard shows.
   */
  const fingerColours = computed(() => !o.onScreen.value && (level.value === 'easy' || (o.guided && (level.value === 'medium' || afterMistake.value))))
  /** The hands: shown with the keyboard's colours; null = no hands. Lit finger whenever the key is marked. */
  const hands = computed<'finger' | 'legend' | null>(() => {
    if (!fingerColours.value) return null
    return lightKey.value ? 'finger' : 'legend'
  })
  /** "Fingers back on the bumps": in lessons, after a wrong key, on a physical keyboard (a phone has no bumps). */
  const homeNote = computed(() => o.guided && missed.value && !o.onScreen.value)

  return { level, showKeyboard, lightKey, showHint, fingerColours, hands, homeNote, onWrong, reset }
}
