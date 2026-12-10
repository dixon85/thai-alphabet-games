import { mountSuspended } from '@nuxt/test-utils/runtime'
import { flushPromises } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import InstallButton from '~/components/install/InstallButton.vue'
import { listenForInstall, resetInstall } from '~/composables/useInstall'

const DESKTOP_CHROME = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36'
const IPHONE_SAFARI = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.6 Mobile/15E148 Safari/604.1'
const IPHONE_CHROME = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/143.0 Mobile/15E148 Safari/604.1'

function browser(ua: string, standalone = false) {
  Object.defineProperty(window.navigator, 'userAgent', { value: ua, configurable: true })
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

beforeEach(() => {
  useSettingsStore().update({ installDismissed: false })
})
afterEach(() => {
  vi.restoreAllMocks()
  resetInstall()
})

describe('Add to Home Screen', () => {
  it('isn\'t offered where the browser can\'t install the app', async () => {
    browser(DESKTOP_CHROME)
    const w = await mountSuspended(InstallButton, { props: { variant: 'card' } })
    expect(w.text()).toBe('')
    browser(IPHONE_CHROME) // Chrome on iOS: no prompt, and not Safari
    await flushPromises()
    expect(w.text()).toBe('')
  })

  it('opens the browser\'s install prompt in Chrome, then goes once installed', async () => {
    browser(DESKTOP_CHROME)
    const w = await mountSuspended(InstallButton, { props: { variant: 'card' } })
    const event = offerInstall('accepted')
    expect(event.defaultPrevented).toBe(true) // the button, not the browser's own banner
    await flushPromises()
    expect(w.text()).toContain('Put Thai Alphabet on your home screen')
    await w.get('button.btn--primary').trigger('click')
    await flushPromises()
    expect(event.prompt).toHaveBeenCalledOnce()
    expect(w.text()).toBe('')
  })

  it('is hidden in the installed app', async () => {
    browser(IPHONE_SAFARI, true)
    const w = await mountSuspended(InstallButton, { props: { variant: 'card' } })
    offerInstall()
    await flushPromises()
    // The installed app never gets the prompt; and Safari's how-to isn't offered either.
    expect(w.text()).toBe('')
  })

  it('remembers No thanks on the home page, but Settings still offers it', async () => {
    browser(DESKTOP_CHROME)
    offerInstall()
    const card = await mountSuspended(InstallButton, { props: { variant: 'card' } })
    await card.get('button.btn--link').trigger('click')
    expect(card.text()).toBe('')
    expect(useSettingsStore().settings.installDismissed).toBe(true)
    const settingsButton = await mountSuspended(InstallButton)
    expect(settingsButton.text()).toBe('Add to Home Screen')
  })

  it('shows Safari on iPhone how to add it, and offers to save progress for the app', async () => {
    browser(IPHONE_SAFARI)
    const w = await mountSuspended(InstallButton, { attachTo: document.body })
    await w.get('button').trigger('click')
    await flushPromises()
    const dialog = w.get('dialog')
    expect((dialog.element as HTMLDialogElement).open).toBe(true)
    expect(dialog.text()).toContain('tap Share')
    expect(dialog.text()).toContain('Add to Home Screen')
    expect(dialog.text()).toContain('Save progress file')
    await dialog.findAll('button').find(b => b.text() === 'Close')!.trigger('click')
    await flushPromises()
    expect((dialog.element as HTMLDialogElement).open).toBe(false)
    w.unmount()
  })
})
