import { introClassPair, introNameLetters, introSoundAlikes, introTones } from '../../content/intro'
import { SOUND_BACKSTOP_MS } from '../../app/utils/playInTurn'
import { expect, type Page } from '@playwright/test'

// Shared by the end-to-end tests: a stand-in Thai voice, and saved progress and settings as a returning
// learner's browser has them.

/**
 * A stand-in Thai device voice that logs what it says ("say:<text>") and reports each sound's end after `ms`.
 * Items with a recording play as clips instead, logged as "clip:<item id>": which one plays depends on the
 * checkout (public/audio and content/recorded.json), so a test accepts either (heard()).
 */
export async function fakeThaiVoice(page: Page, ms = 150) {
  await page.addInitScript((ms) => {
    const said: string[] = []
    ;(window as unknown as { said: string[] }).said = said
    const voice = { name: 'Test Thai', lang: 'th-TH', default: false, localService: true, voiceURI: 'test-thai' }
    class Utterance {
      text: string
      lang = ''
      voice: unknown = null
      rate = 1
      onend: (() => void) | null = null
      onerror: (() => void) | null = null
      constructor(text: string) {
        this.text = text
      }
    }
    let current: Utterance | null = null
    let timer: ReturnType<typeof setTimeout> | undefined
    const synth = {
      speaking: false,
      pending: false,
      paused: false,
      onvoiceschanged: null,
      getVoices: () => [voice],
      speak(u: Utterance) {
        said.push(`say:${u.text}`)
        current = u
        synth.speaking = true
        timer = setTimeout(() => {
          synth.speaking = false
          current = null
          u.onend?.()
        }, ms)
      },
      cancel() {
        clearTimeout(timer)
        synth.speaking = false
        const u = current
        current = null
        u?.onerror?.()
      },
      pause() {},
      resume() {},
      addEventListener() {},
      removeEventListener() {},
    }
    Object.defineProperty(window, 'speechSynthesis', { value: synth, configurable: true })
    Object.defineProperty(window, 'SpeechSynthesisUtterance', { value: Utterance, configurable: true })

    // Recorded clips play through Web Audio instead (a checkout with public/audio): each buffer is traced back
    // to the file it came from, so a clip starting is logged as "clip:<item id>" in the same list.
    const fileOf = new WeakMap<object, string>()
    const arrayBuffer = Response.prototype.arrayBuffer
    Response.prototype.arrayBuffer = async function () {
      const data = await arrayBuffer.call(this)
      fileOf.set(data, this.url)
      return data
    }
    const decode = BaseAudioContext.prototype.decodeAudioData
    BaseAudioContext.prototype.decodeAudioData = function (data: ArrayBuffer, ...rest: unknown[]) {
      const url = fileOf.get(data)
      return (decode as (d: ArrayBuffer, ...r: unknown[]) => Promise<AudioBuffer>).call(this, data, ...rest).then((buffer) => {
        if (url) fileOf.set(buffer, url)
        return buffer
      })
    } as typeof decode
    const start = AudioBufferSourceNode.prototype.start
    AudioBufferSourceNode.prototype.start = function (...args: Parameters<typeof start>) {
      const url = this.buffer ? fileOf.get(this.buffer) : undefined
      if (url) said.push(`clip:${url.split('/').pop()!.replace(/\.mp3$/, '')}`)
      return start.apply(this, args)
    }
  }, ms)
}

/** Saved progress and settings, as a returning learner's browser has them. */
export async function seed(page: Page, opts: { lessons?: string[], at?: number, seenTips?: string[], shortcuts?: boolean }) {
  await page.addInitScript((o) => {
    if (sessionStorage.getItem('seeded')) return
    sessionStorage.setItem('seeded', '1')
    const at = o.at ?? Date.now()
    const lessons = Object.fromEntries((o.lessons ?? []).map(id => [id, { accuracy: 1, newItemAccuracy: 1, firstAt: at, at }]))
    localStorage.setItem('tag:v1:progress', JSON.stringify({ schemaVersion: 1, data: {
      bests: {}, attempts: [], lessons, results: [], mastery: {}, placement: null, typing: 'yes', openLesson: null, openPractice: null, carryOver: {}, updatedAt: at,
    } }))
    const settings: Record<string, unknown> = { seenTips: o.seenTips ?? [] }
    if (o.shortcuts !== undefined) settings.keyboardShortcuts = o.shortcuts
    localStorage.setItem('tag:v1:settings', JSON.stringify({ schemaVersion: 1, data: settings }))
  }, opts)
}


/**
 * Does what introduction screen n asks, so its Next (or Continue) is ready (Stage 6.4.2: Next waits for each
 * screen's sounds and task). Works with a Thai voice (fakeThaiVoice), recorded clips, or neither. With real
 * recordings a screen takes several seconds (Play all of five tones is about 7), so a whole walk needs a test
 * timeout of its own: INTRO_WALK_MS.
 */
export async function completeIntroScreen(page: Page, n: number) {
  const main = page.locator('main')
  const playAll = main.getByRole('button', { name: /Play all/ })
  const sounds = INTRO_SCREEN_SOUNDS[n] ?? 0
  if (sounds) {
    await playAll.click()
    await expect(main.getByRole('button', { name: /Play all/ }), `screen ${n}: Play all didn't finish`).toBeVisible({ timeout: playAllMs(sounds) })
  }
  if (n === 2) await main.locator('.intro__options button').nth(1).click()
  if (n === 3) {
    for (let i = 0; i < 4; i++) await main.locator('.intro__chip').nth(i).press('Enter')
  }
  if (n === 4) {
    await main.getByRole('button', { name: /Hear one and guess the tone/ }).click()
    const options = main.locator('.intro__options button')
    for (let i = 0; i < 5; i++) {
      await options.nth(i).click()
      if ((await main.locator('.intro__verdict').innerText()).startsWith('Right')) break
    }
  }
  if (n === 6) {
    await main.locator('.intro__gap').nth(1).click()
    await main.locator('.intro__gap').nth(3).click()
  }
  // On a failure, the message says which screen and what it was still waiting for (the line under Next).
  const next = main.getByRole('button', { name: /^(Next|Continue)/ })
  await expect.poll(async () => (await next.isEnabled()) ? 'ready' : `screen ${n}: ${await main.locator('#intro-wait').innerText().catch(() => '?')}`, { timeout: playAllMs(2) }).toBe('ready')
}

/**
 * The most Play all of `sounds` can take: each sound may take SOUND_BACKSTOP_MS to start (a fetch or decode that
 * stalls is then given up) and SOUND_BACKSTOP_MS to end, plus the gaps. Usually far less, but under load
 * (several test browsers at once) a clip's decode can stall in headless Chromium, as it can on a busy phone; the
 * app gives up on it at the limit (Stage 6.5.1). Waiting this long tests what the app promises, Play all always
 * finishes, without failing on a slow machine.
 */
export const playAllMs = (sounds: number) => sounds * (2 * SOUND_BACKSTOP_MS + 400) + 5_000

/** How many sounds each introduction screen's Play all plays (IntroLesson's screenSounds). */
const INTRO_SCREEN_SOUNDS: Record<number, number> = { 1: introNameLetters.length, 2: introSoundAlikes.length, 4: introTones.length, 5: introClassPair.length }

/** A walk through the whole introduction, with real recordings and axe checks between screens: every Play all at
 * its longest, with time over for the axe checks. */
export const INTRO_WALK_MS = Object.values(INTRO_SCREEN_SOUNDS).reduce((ms, n) => ms + playAllMs(n), 0) + 6 * playAllMs(2) + 60_000

/**
 * Does what a concept slide asks, so its Next (or Practise it, or Continue) is ready (Stage 6.4.4: Next waits for
 * the slide's examples to be heard and its questions answered). Works with recordings, a voice, or neither.
 */
export async function completeSlide(page: Page) {
  // A click on the prerendered HTML before Vue hydrates it does nothing.
  await hydrated(page)
  const main = page.locator('main')
  const playAll = main.getByRole('button', { name: /Play all/ })
  const examples = await main.locator('.slides__examples button').count()
  if (await playAll.count()) {
    await playAll.click()
    await expect(main.getByRole('button', { name: /Play all/ }), 'Play all didn\'t finish').toBeVisible({ timeout: playAllMs(examples) })
  }
  else if (await main.locator('.slides__examples button').count()) await main.locator('.slides__examples button').first().click()
  const questions = main.locator('.slides__question')
  for (let i = 0; i < await questions.count(); i++) await questions.nth(i).getByRole('button').first().click()
  const next = main.getByRole('button', { name: /^(Next|Practise it|Continue)/ })
  await expect.poll(async () => (await next.isEnabled()) ? 'ready' : await main.locator('#slides-wait').innerText().catch(() => '?'), { timeout: playAllMs(Math.max(examples, 2)) }).toBe('ready')
}

/** Waits until Vue has hydrated the page: a click on prerendered HTML before then does nothing. */
export async function hydrated(page: Page) {
  await page.waitForFunction(() => {
    const app = (document.querySelector('#__nuxt') as { __vue_app__?: { config: { globalProperties: { $nuxt?: { isHydrating?: boolean } } } } } | null)?.__vue_app__
    return app?.config.globalProperties.$nuxt?.isHydrating === false
  })
}

/** A walk through a concept lesson's slides (three, with their examples): each Play all at its longest. */
export const SLIDES_WALK_MS = 3 * playAllMs(6) + 30_000
