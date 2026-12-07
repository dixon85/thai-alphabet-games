import { fitGrid } from '~/utils/fitGrid'

/**
 * Keeps a grid of square cells sized to fit the screen below its own top edge (the game bar and anything above
 * it inside the game are allowed for), recalculating on resize and when the number of cells changes.
 * Returns CSS custom properties for --cols and --cell.
 */
export function useFitGrid(grid: Ref<HTMLElement | null>, count: MaybeRefOrGetter<number>, options: { gap: number, below?: number }) {
  const layout = ref({ cols: 4, cell: 88 })

  function measure() {
    const el = grid.value
    const n = toValue(count)
    if (!el || !n) return
    const stage = el.closest('.game__stage') as HTMLElement | null
    // Space above the grid inside the game (bar, question), measured from the game's top, which sits at the
    // top of the screen while playing.
    const above = stage ? el.getBoundingClientRect().top - stage.getBoundingClientRect().top : 0
    const height = window.innerHeight - above - (options.below ?? 0) - 48
    layout.value = fitGrid(n, el.clientWidth || el.parentElement?.clientWidth || 320, Math.max(height, 200), options.gap)
  }

  let observer: ResizeObserver | null = null
  onMounted(() => {
    window.addEventListener('resize', measure)
    if ('ResizeObserver' in window) observer = new ResizeObserver(() => measure())
  })
  watch(grid, (el, old) => {
    if (old) observer?.unobserve(old)
    if (el) {
      observer?.observe(el.parentElement ?? el)
      void nextTick(measure)
    }
  }, { flush: 'post' })
  watch(() => toValue(count), () => void nextTick(measure))
  onBeforeUnmount(() => {
    window.removeEventListener('resize', measure)
    observer?.disconnect()
  })

  return computed(() => ({ '--cols': layout.value.cols, '--cell': `${layout.value.cell}px` }))
}
