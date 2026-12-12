/**
 * Keeps --header-h equal to the sticky header's real height, so `scroll-padding-top`
 * stops headings and focused elements hiding under it (WCAG 2.4.11).
 *
 * Changing a variable on the root restyles every element on the page, which took 300–400 ms of a mid-range
 * phone's start-up (Stage 6.2). So the height comes from the ResizeObserver (after layout, rather than
 * offsetHeight, which forced an early layout), and the variable is written only when the height differs from
 * what the stylesheet already says (main.scss sets the usual 61px).
 */
export function useHeaderHeight(header: Ref<HTMLElement | null>) {
  let observer: ResizeObserver | null = null
  let last: number | null = null

  onMounted(() => {
    const el = header.value
    if (!el || !('ResizeObserver' in window)) return
    observer = new ResizeObserver(([entry]) => {
      const height = Math.round(entry!.borderBoxSize?.[0]?.blockSize ?? entry!.contentRect.height)
      // Styles are up to date when the observer reports, so reading the variable costs nothing.
      last ??= Number.parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--header-h'))
      if (height === last) return
      last = height
      document.documentElement.style.setProperty('--header-h', `${height}px`)
    })
    observer.observe(el)
  })

  onBeforeUnmount(() => observer?.disconnect())
}
