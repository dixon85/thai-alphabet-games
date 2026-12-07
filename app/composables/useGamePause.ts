import { IDLE_MS } from '~/utils/keepAwake'

export type PauseReason = 'manual' | 'hidden' | 'idle'

/**
 * Pause for the timed games (Typing Dojo, Letter Rain, Class Sort's timed levels). The game decides what
 * pausing means for it (stop the clock, stop the letters falling); this handles when:
 * - Esc, or the game bar's Pause button (the game passes `toggle` to GameFrame);
 * - the tab is hidden or the window minimised;
 * - 2 minutes without a key press or tap, the same moment the inaudible speaker tone stops
 *   (utils/keepAwake.ts), so the key press that resumes also wakes the speakers.
 * Untimed games (the quizzes, Memory) have no clock to stop, so they don't pause.
 */
export function useGamePause(opts: {
  /** A round is running and can be paused. */
  active: () => boolean
  onPause?: (reason: PauseReason) => void
  onResume?: () => void
  /** Pause after this long without input (default 2 minutes); 0 to never. */
  idleMs?: number
}) {
  const paused = ref(false)
  const reason = ref<PauseReason | null>(null)
  const idleMs = opts.idleMs ?? IDLE_MS
  let idleTimer: ReturnType<typeof setTimeout> | undefined

  function armIdle() {
    clearTimeout(idleTimer)
    if (idleMs > 0 && opts.active() && !paused.value) idleTimer = setTimeout(() => pause('idle'), idleMs)
  }

  function pause(why: PauseReason = 'manual') {
    if (paused.value || !opts.active()) return
    clearTimeout(idleTimer)
    paused.value = true
    reason.value = why
    opts.onPause?.(why)
  }

  function resume() {
    if (!paused.value) return
    paused.value = false
    reason.value = null
    opts.onResume?.()
    armIdle()
  }

  function toggle() {
    if (paused.value) resume()
    else pause('manual')
  }

  function onKeydown(e: KeyboardEvent) {
    // Typing Dojo's hidden input (for phone keyboards) can have focus, so Esc counts wherever it's pressed.
    if (e.key === 'Escape' && (paused.value || opts.active())) {
      e.preventDefault()
      toggle()
      return
    }
    if (!paused.value) armIdle()
  }
  function onPointer() {
    if (!paused.value) armIdle()
  }
  function onVisibility() {
    if (document.visibilityState === 'hidden') pause('hidden')
  }

  // A round that ends (finished, quit, restarted) is no longer paused.
  watch(() => opts.active(), (on) => {
    if (on) armIdle()
    else {
      clearTimeout(idleTimer)
      paused.value = false
      reason.value = null
    }
  })

  onMounted(() => {
    // Capture, so Esc reaches here before a game's own key handler.
    window.addEventListener('keydown', onKeydown, { capture: true })
    window.addEventListener('pointerdown', onPointer, { capture: true, passive: true })
    document.addEventListener('visibilitychange', onVisibility)
    armIdle()
  })
  onBeforeUnmount(() => {
    clearTimeout(idleTimer)
    window.removeEventListener('keydown', onKeydown, { capture: true })
    window.removeEventListener('pointerdown', onPointer, { capture: true })
    document.removeEventListener('visibilitychange', onVisibility)
  })

  return { paused: readonly(paused), reason: readonly(reason), pause, resume, toggle }
}
