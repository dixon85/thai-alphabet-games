/**
 * ← and → move to the previous or next item (letters, vowels).
 * Ignored while typing in a field, inside widgets that use arrow keys themselves, and with Alt / Ctrl / Meta held
 * (Alt + ← is the browser's Back).
 */
export function useArrowNav(previous: MaybeRefOrGetter<string | undefined>, next: MaybeRefOrGetter<string | undefined>) {
  function onKey(e: KeyboardEvent) {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return
    if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return
    const target = e.target as HTMLElement | null
    if (target) {
      if (['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName) || target.isContentEditable) return
      if (target.closest('[role="radiogroup"], [role="slider"], [role="tablist"], [role="listbox"]')) return
    }
    const path = toValue(e.key === 'ArrowLeft' ? previous : next)
    if (!path) return
    e.preventDefault()
    void navigateTo(path)
  }

  onMounted(() => window.addEventListener('keydown', onKey))
  onBeforeUnmount(() => window.removeEventListener('keydown', onKey))
}
