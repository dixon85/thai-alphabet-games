import { majorityInput, type InputMethod } from '~/utils/inputMethod'

/**
 * The input this learner most likely uses right now: a physical keyboard where there's a fine pointer
 * (a computer), otherwise the screen. A real key press anywhere switches it to keys (a tablet with a
 * keyboard); a tap on the on-screen keyboard switches it back. Decided in the browser only, after
 * hydration, so the server HTML never depends on it.
 */
export function useLikelyInput() {
  const likely = useState<InputMethod>('likely-input', () => 'keys')
  const decided = useState('likely-input-decided', () => false)
  onMounted(() => {
    if (decided.value) return
    decided.value = true
    likely.value = window.matchMedia('(any-pointer: fine)').matches ? 'keys' : 'screen'
    // Phone keyboards type into text fields (and Android reports keyCode 229), so presses there don't count.
    window.addEventListener('keydown', (e) => {
      const tag = (e.target as HTMLElement | null)?.tagName
      if (e.isComposing || e.keyCode === 229 || tag === 'INPUT' || tag === 'TEXTAREA') return
      likely.value = 'keys'
    }, { passive: true })
  })
  return likely
}

/** Counts one round's key presses by input method, and keeps the shared "likely input" up to date. */
export function useInputTally() {
  const likely = useLikelyInput()
  const counts = reactive<Record<InputMethod, number>>({ keys: 0, screen: 0 })
  function count(method: InputMethod) {
    counts[method] += 1
    likely.value = method
  }
  function reset() {
    counts.keys = 0
    counts.screen = 0
  }
  /** The method used for most of this round. */
  const method = computed(() => majorityInput(counts, likely.value))
  return { counts: readonly(counts), count, reset, method, likely }
}
