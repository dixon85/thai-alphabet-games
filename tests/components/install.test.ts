import { mountSuspended } from '@nuxt/test-utils/runtime'
import { flushPromises } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import InstallButton from '~/components/install/InstallButton.vue'
import InstallSettings from '~/components/install/InstallSettings.vue'
import { initProgressFile } from '~/composables/useProgressFile'
import { listenForInstall, resetInstall } from '~/composables/useInstall'
import { emptyProgress } from '~/stores/progress'

const DESKTOP_CHROME = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36'
const IPHONE_SAFARI = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.6 Mobile/15E148 Safari/604.1'
const IPHONE_CHROME = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/143.0 Mobile/15E148 Safari/604.1'
const WINDOWS_FIREFOX = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:146.0) Gecko/20100101 Firefox/146.0'
const MAC_SAFARI = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.6 Safari/605.1.15'
const DAY = 24 * 60 * 60 * 1000

/** A browser: its user agent, whether this is the installed app, and what getInstalledRelatedApps answers. */
function browser(ua: string, { standalone = false, related = undefined as { platform: string }[] | undefined } = {}) {
  Object.defineProperty(window.navigator, 'userAgent', { value: ua, configurable: true })
  Object.defineProperty(window.navigator, 'getInstalledRelatedApps', { value: related && (async () => related), configurable: true })
  vi.spyOn(window, 'matchMedia').mockImplementation(q => ({ matches: standalone && q.includes('standalone'), media: q, addEventListener() {}, removeEventListener() {} }) as unknown as MediaQueryList)
  resetInstall()
  listenForInstall()
}

/** Chrome's install prompt, as it reaches the page. */
function offerInstall(outcome: 'accepted' | 'dismissed' = 'accepted') {
  const event = Object.assign(new Event('beforeinstallprompt', { cancelable: true }), {
    prompt: vi.fn(async () => {}),
    userChoice: Promise.resolve({ outcome }),
  })
  window.dispatchEvent(event)
  return event
}

const banner = (w: { find: (s: string) => { exists: () => boolean } }) => w.find('.install-banner').exists()

beforeEach(() => {
  localStorage.clear()
  useSettingsStore().update({ installDismissed: false })
  // A learner who has done a lesson, and saved it, so no save card is due.
  const progress = useProgressStore()
  progress.replace(emptyProgress())
  progress.completeLesson('set-1/ko_kai', 1, 1)
  initProgressFile()
})
afterEach(() => {
  vi.restoreAllMocks()
  resetInstall()
})

describe('the Add to Home Screen banner', () => {
  it('opens the browser\'s install prompt in Chrome, then goes once installed', async () => {
    browser(DESKTOP_CHROME)
    const w = await mountSuspended(InstallButton, { props: { variant: 'card' } })
    const event = offerInstall('accepted')
    expect(event.defaultPrevented).toBe(true) // the banner, not the browser's own
    await flushPromises()
    expect(w.text()).toContain('Put Thai Alphabet on your home screen')
    await w.get('button.btn--primary').trigger('click')
    await flushPromises()
    expect(event.prompt).toHaveBeenCalledOnce()
    expect(banner(w)).toBe(false)
  })

  it('waits until the learner has done a lesson', async () => {
    useProgressStore().replace(emptyProgress())
    browser(DESKTOP_CHROME)
    offerInstall()
    const w = await mountSuspended(InstallButton, { props: { variant: 'card' } })
    await flushPromises()
    expect(banner(w)).toBe(false)
    useProgressStore().completeLesson('set-1/ko_kai', 1, 1)
    await flushPromises()
    expect(banner(w)).toBe(true)
  })

  it('isn\'t offered where the page can\'t start installing', async () => {
    for (const ua of [DESKTOP_CHROME /* no prompt: a private window */, IPHONE_CHROME, WINDOWS_FIREFOX, MAC_SAFARI]) {
      browser(ua)
      const w = await mountSuspended(InstallButton, { props: { variant: 'card' } })
      await flushPromises()
      expect(banner(w), ua).toBe(false)
      w.unmount()
    }
  })

  it('is hidden in the installed app', async () => {
    browser(IPHONE_SAFARI, { standalone: true })
    const w = await mountSuspended(InstallButton, { props: { variant: 'card' } })
    offerInstall()
    await flushPromises()
    expect(banner(w)).toBe(false)
  })

  it('steps aside while Safari\'s "may soon clear it" card shows, which has the same button', async () => {
    browser(IPHONE_SAFARI)
    // Back after 5 days, with progress never saved to a file.
    initProgressFile(Date.now() - 5 * DAY)
    initProgressFile()
    const w = await mountSuspended(InstallButton, { props: { variant: 'card' } })
    await flushPromises()
    expect(banner(w)).toBe(false)
  })

  it('remembers No thanks, but Settings still offers it', async () => {
    browser(DESKTOP_CHROME)
    offerInstall()
    const card = await mountSuspended(InstallButton, { props: { variant: 'card' } })
    await flushPromises()
    await card.get('button.btn--link').trigger('click')
    expect(banner(card)).toBe(false)
    expect(useSettingsStore().settings.installDismissed).toBe(true)
    const settings = await mountSuspended(InstallSettings)
    await flushPromises()
    expect(settings.get('button').text()).toBe('Add to Home Screen')
  })

  it('shows Safari on iPhone how to add it, and offers to save progress for the app', async () => {
    browser(IPHONE_SAFARI)
    const w = await mountSuspended(InstallButton, { attachTo: document.body })
    await flushPromises()
    await w.get('button').trigger('click')
    await flushPromises()
    const dialog = w.get('dialog')
    expect((dialog.element as HTMLDialogElement).open).toBe(true)
    expect(dialog.text()).toContain('tap Share')
    expect(dialog.text()).toContain('Save progress file')
    await dialog.findAll('button').find(b => b.text() === 'Close')!.trigger('click')
    await flushPromises()
    expect((dialog.element as HTMLDialogElement).open).toBe(false)
    w.unmount()
  })
})

describe('Settings → App', () => {
  const app = async () => {
    const w = await mountSuspended(InstallSettings)
    await flushPromises()
    return w
  }

  it('says when this is the installed app', async () => {
    browser(DESKTOP_CHROME, { standalone: true })
    const w = await app()
    expect(w.text()).toContain('You\'re using Thai Alphabet as an installed app')
    expect(w.find('button').exists()).toBe(false)
  })

  it('becomes the installed app when installing moves the tab into the app window', async () => {
    // Chrome and Edge on a computer: the page isn't reloaded; it gets appinstalled, then its display mode changes.
    let modeChanged: ((e: { matches: boolean }) => void) | undefined
    browser(DESKTOP_CHROME)
    vi.spyOn(window, 'matchMedia').mockImplementation(q => ({ matches: false, media: q, addEventListener: (_: string, f: (e: { matches: boolean }) => void) => (modeChanged = f), removeEventListener() {} }) as unknown as MediaQueryList)
    resetInstall()
    listenForInstall()
    offerInstall()
    const w = await app()
    expect(w.get('button').text()).toBe('Add to Home Screen')
    window.dispatchEvent(new Event('appinstalled'))
    modeChanged!({ matches: true })
    window.dispatchEvent(new Event('appinstalled')) // in either order
    await flushPromises()
    expect(w.text()).toContain('You\'re using Thai Alphabet as an installed app')
  })

  it('says when this browser already has it installed', async () => {
    browser(DESKTOP_CHROME, { related: [{ platform: 'webapp' }] })
    const w = await app()
    expect(w.text()).toContain('already installed in this browser')
    expect(w.find('button').exists()).toBe(false)
  })

  it('says where to find it in Firefox and in Safari on a Mac', async () => {
    browser(WINDOWS_FIREFOX)
    expect((await app()).text()).toContain('click Add to taskbar')
    browser(MAC_SAFARI)
    expect((await app()).text()).toContain('Add to Dock')
  })

  it('has nothing to say where the app can\'t be installed', async () => {
    browser(IPHONE_CHROME)
    expect((await app()).find('fieldset').exists()).toBe(false)
  })
})
