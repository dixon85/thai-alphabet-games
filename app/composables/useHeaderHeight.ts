/**
 * Keeps --header-h equal to the sticky header's real height, so `scroll-padding-top`
 * stops headings and focused elements hiding under it (WCAG 2.4.11).
 */
export function useHeaderHeight(header: Ref<HTMLElement | null>) {
  let observer: ResizeObserver | null = null

  onMounted(() => {
    const el = header.value
    if (!el) return
    const update = () => document.documentElement.style.setProperty('--header-h', `${el.offsetHeight}px`)
    update()
    if ('ResizeObserver' in window) {
      observer = new ResizeObserver(update)
      observer.observe(el)
    }
  })

  onBeforeUnmount(() => observer?.disconnect())
}
