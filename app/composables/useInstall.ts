import { isSafariTab } from '~/utils/platform'

/**
 * Installing the app (Stage 5.4): whether this browser can add it to the home screen, and how.
 *
 * - 'prompt': Chrome, Edge and Samsung Internet hand the page an install prompt (`beforeinstallprompt`), only while
 *   the app isn't installed. It's kept from the moment it fires (plugins/install.client.ts) and can be shown once.
 * - 'safari': Safari on iPhone and iPad has no prompt: the learner adds it from the Share menu, so we show how.
 * - null: already running as an installed app, or a browser that can't install it (Firefox, Safari on a Mac,
 *   Chrome on iOS), or no prompt yet.
 */
export type InstallKind = 'prompt' | 'safari' | null

interface InstallPromptEvent extends Event {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

const deferred = shallowRef<InstallPromptEvent | null>(null)
const installed = ref(false)
const safariTab = ref(false)

/** Called once, as early as possible: the prompt can fire before any page has mounted. */
export function listenForInstall(): void {
  const standalone = matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true
  installed.value = standalone
  safariTab.value = isSafariTab(navigator.userAgent, navigator.maxTouchPoints, standalone)
  window.addEventListener('beforeinstallprompt', (event) => {
    // Keep it for the button, instead of the browser's own banner.
    event.preventDefault()
    deferred.value = event as InstallPromptEvent
  })
  window.addEventListener('appinstalled', () => {
    installed.value = true
    deferred.value = null
  })
}

export function useInstall() {
  const kind = computed<InstallKind>(() => {
    if (installed.value) return null
    if (deferred.value) return 'prompt'
    return safariTab.value ? 'safari' : null
  })

  /** Opens the browser's install prompt. True if the learner installed it. */
  async function prompt(): Promise<boolean> {
    const event = deferred.value
    if (!event) return false
    // A prompt can be shown only once; Chrome fires a fresh one later if it's declined.
    deferred.value = null
    await event.prompt()
    const { outcome } = await event.userChoice
    if (outcome === 'accepted') installed.value = true
    return outcome === 'accepted'
  }

  return { kind, prompt }
}

/** For tests: back to a fresh page. */
export function resetInstall(): void {
  deferred.value = null
  installed.value = false
  safariTab.value = false
}
