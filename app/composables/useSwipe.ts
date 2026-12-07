/**
 * Calls `onLeft` / `onRight` after a quick horizontal swipe on `area` (touch screens).
 * Mostly-vertical movement is left alone so the page still scrolls normally.
 */
export function useSwipe(area: Ref<HTMLElement | null>, handlers: { onLeft: () => void, onRight: () => void }) {
  let startX = 0
  let startY = 0
  let startT = 0

  function onStart(e: TouchEvent) {
    if (e.touches.length !== 1) return
    startX = e.touches[0]!.clientX
    startY = e.touches[0]!.clientY
    startT = Date.now()
  }

  function onEnd(e: TouchEvent) {
    const touch = e.changedTouches[0]
    if (!touch || !startT) return
    const dx = touch.clientX - startX
    const dy = touch.clientY - startY
    const quick = Date.now() - startT < 700
    startT = 0
    if (!quick || Math.abs(dx) < 60 || Math.abs(dx) < Math.abs(dy) * 1.5) return
    if (dx < 0) handlers.onLeft()
    else handlers.onRight()
  }

  watch(area, (el, old) => {
    old?.removeEventListener('touchstart', onStart)
    old?.removeEventListener('touchend', onEnd)
    el?.addEventListener('touchstart', onStart, { passive: true })
    el?.addEventListener('touchend', onEnd, { passive: true })
  }, { immediate: true, flush: 'post' })

  onBeforeUnmount(() => {
    area.value?.removeEventListener('touchstart', onStart)
    area.value?.removeEventListener('touchend', onEnd)
  })
}
