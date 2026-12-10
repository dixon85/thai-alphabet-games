import { isSafariTab, manualInstall, type ManualInstall } from '~/utils/platform'

/**
 * Installing the app (Stages 5.4 and 5.4.1): whether it's installed, and how this browser can install it.
 *
 * `installed`:
 * - 'app': running as the installed app. Watched, not just read at the start: on a computer, installing moves the
 *   open tab into the new app window without reloading it, so the page becomes the app while it runs;
 * - 'browser': a tab of a browser that has it installed (Chrome and Edge 140+ on computers, Chrome on Android:
 *   `navigator.getInstalledRelatedApps`, with the manifest naming the app itself; the build writes it);
 * - null: not installed, or the browser can't tell (Safari, Firefox).
 *
 * `kind`, while it isn't installed:
 * - 'prompt': Chrome, Edge and Samsung Internet hand the page an install prompt (`beforeinstallprompt`), only
 *   while the app isn't installed. It's kept from the moment it fires (plugins/install.client.ts), shown once;
 * - 'safari': Safari on iPhone and iPad has no prompt: the how-to shows the Share menu steps;
 * - a ManualInstall: Firefox, or Safari on a Mac, install from their own menus: Settings says where;
 * - null: no way to install here (private windows, Chrome on iOS, older browsers), or no prompt yet.
 */
export type InstallKind = 'prompt' | 'safari' | ManualInstall | null

interface InstallPromptEvent extends Event {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

const deferred = shallowRef<InstallPromptEvent | null>(null)
const installed = ref<'app' | 'browser' | null>(null)
const safariTab = ref(false)
const manual = ref<ManualInstall | null>(null)

/** Called once, as early as possible: the prompt can fire before any page has mounted. */
export function listenForInstall(): void {
  const standaloneQuery = matchMedia('(display-mode: standalone)')
  const standalone = standaloneQuery.matches || (navigator as { standalone?: boolean }).standalone === true
  installed.value = standalone ? 'app' : null
  standaloneQuery.addEventListener?.('change', (event) => {
    if (event.matches) {
      installed.value = 'app'
      deferred.value = null
    }
  })
  safariTab.value = isSafariTab(navigator.userAgent, navigator.maxTouchPoints, standalone)
  manual.value = standalone ? null : manualInstall(navigator.userAgent, navigator.maxTouchPoints)
  window.addEventListener('beforeinstallprompt', (event) => {
    // Keep it for the button, instead of the browser's own banner.
    event.preventDefault()
    deferred.value = event as InstallPromptEvent
  })
  window.addEventListener('appinstalled', () => {
    // The tab may be about to become the app window (above); 'app' is never downgraded.
    if (installed.value !== 'app') installed.value = 'browser'
    deferred.value = null
  })
  const related = (navigator as { getInstalledRelatedApps?: () => Promise<{ platform: string }[]> }).getInstalledRelatedApps
  if (!standalone && related) {
    related.call(navigator)
      .then((apps) => {
        if (apps.some(a => a.platform === 'webapp') && installed.value === null) installed.value = 'browser'
      })
      .catch(() => { /* can't tell: say nothing */ })
  }
}

export function useInstall() {
  const kind = computed<InstallKind>(() => {
    if (installed.value) return null
    if (deferred.value) return 'prompt'
    if (safariTab.value) return 'safari'
    return manual.value
  })

  /** Opens the browser's install prompt. True if the learner installed it. */
  async function prompt(): Promise<boolean> {
    const event = deferred.value
    if (!event) return false
    // A prompt can be shown only once; Chrome fires a fresh one later if it's declined.
    deferred.value = null
    await event.prompt()
    const { outcome } = await event.userChoice
    if (outcome === 'accepted' && installed.value !== 'app') installed.value = 'browser'
    return outcome === 'accepted'
  }

  return { kind, installed: readonly(installed), prompt }
}

/** For tests: back to a fresh page. */
export function resetInstall(): void {
  deferred.value = null
  installed.value = null
  safariTab.value = false
  manual.value = null
}
