import { createShortcutRegistry, type ShortcutHandlers } from '~/utils/shortcuts'

// One registry for the whole app (utils/shortcuts.ts has the keys and the rules).
let registry: ReturnType<typeof createShortcutRegistry> | null = null
/** Screens where every key is typed (Typing Dojo, Letter Rain): shortcuts wait while any is open. */
const typingScreens = ref(0)

function modalOpen(): boolean {
  try {
    return !!document.querySelector('dialog:modal')
  }
  catch {
    return !!document.querySelector('dialog[open]')
  }
}

function getRegistry() {
  if (registry) return registry
  registry = createShortcutRegistry({
    // Looked up at each key press (the store of the running app).
    isOn: () => useSettingsStore().settings.keyboardShortcuts,
    // An open dialog (the shortcuts list, Add to Home Screen) has the keyboard; the screen behind it waits.
    typing: () => typingScreens.value > 0 || modalOpen(),
  })
  window.addEventListener('keydown', e => registry!.handle(e))
  return registry
}

/** The shortcuts list (?) is open. One for the app, shown by the layout. */
const helpOpen = ref(false)
export function useShortcutsHelp() {
  return helpOpen
}

/** Keyboard shortcuts for this screen while it's mounted (and `enabled`). The newest screen gets first say. */
export function useShortcuts(handlers: ShortcutHandlers, enabled: MaybeRefOrGetter<boolean> = true) {
  let unregister: (() => void) | undefined
  onMounted(() => (unregister = getRegistry().register(handlers, () => toValue(enabled))))
  onBeforeUnmount(() => unregister?.())
}

/** While `active`, every key is typed into this screen, so no shortcut fires (R, 1–4 and ? are letters there). */
export function useTypingKeys(active: MaybeRefOrGetter<boolean>) {
  let counted = false
  const set = (on: boolean) => {
    if (on === counted) return
    counted = on
    typingScreens.value += on ? 1 : -1
  }
  onMounted(() => watch(() => toValue(active), set, { immediate: true }))
  onBeforeUnmount(() => set(false))
}

/** Shortcuts are on (Settings → Keyboard shortcuts), for showing key hints. */
export function useShortcutsOn() {
  const settings = useSettingsStore()
  return computed(() => settings.settings.keyboardShortcuts)
}

/** How long after a screen appears before Enter counts, so a double press can't skip it (as Next). */
export const ENTER_GUARD_MS = 600

/**
 * Enter presses the main button (`.btn--primary`) inside `root`: the end of a lesson, set results, the
 * placement check. Its heading has focus there (for screen readers), so Enter would otherwise do nothing.
 */
export function usePrimaryEnter(root: Ref<HTMLElement | null>, enabled: MaybeRefOrGetter<boolean> = true) {
  const shownAt = useShownAt(() => toValue(enabled) && !!root.value)
  useShortcuts({
    enter: () => {
      if (performance.now() - shownAt() < ENTER_GUARD_MS) return
      const main = root.value?.querySelector<HTMLElement>('.btn--primary:not(:disabled)')
      if (!main) return false
      main.click()
    },
  }, enabled)
}

/** When `shown` last became true (performance.now()), for key guards. */
export function useShownAt(shown: () => boolean): () => number {
  let at = 0
  onMounted(() => watch(shown, on => on && (at = performance.now()), { immediate: true, flush: 'post' }))
  return () => at
}

/**
 * Whether to mention keys (key caps on buttons, "or press any key", "or R" in a tip): shortcuts are on and the
 * learner is likely using a keyboard. A computer counts from the start; a phone or tablet once a real key is
 * pressed (a Bluetooth keyboard or a keyboard case), since no browser says whether a keyboard is connected
 * (useLikelyInput). Decided in the browser only, so a phone never shows a key hint as the page loads (Stage 6.4).
 */
export function useShowKeys(opts: { shortcut?: MaybeRefOrGetter<boolean> } = {}) {
  const on = useShortcutsOn()
  const likely = useLikelyInput()
  const mounted = ref(false)
  onMounted(() => (mounted.value = true))
  // Keys that work whatever the switch says (Esc, Tab and Enter on a button) need only a likely keyboard.
  return computed(() => mounted.value && (on.value || !toValue(opts.shortcut ?? true)) && likely.value === 'keys')
}
