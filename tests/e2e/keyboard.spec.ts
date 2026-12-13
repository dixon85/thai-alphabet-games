import { expect, test, type Page } from '@playwright/test'
import { phraseId } from '../../content/phrases'
import { keyForChar } from '../../app/utils/kedmanee'

// Stage 6.3: lesson flow and controls. Items in lesson order on the set page; one set of keyboard shortcuts
// (Enter, 1–4, R, ← →, ?) with a switch in Settings; the first card's tips; a good place to stop after a set's
// last lesson.

test.beforeEach(() => test.skip(test.info().project.name !== 'chromium', 'behaviour, not layout: one engine'))

const DAY = 24 * 3600_000

/**
 * A stand-in Thai device voice that logs what it says ("say:<text>") and reports each sound's end after 150 ms.
 * Items with a recording play as clips instead, logged as "clip:<item id>": which one plays depends on the
 * checkout (public/audio and content/recorded.json), so a test accepts either (heard()).
 */
async function fakeThaiVoice(page: Page) {
  await page.addInitScript(() => {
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
        }, 150)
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
  })
}

/** Saved progress and settings, as a returning learner's browser has them. */
async function seed(page: Page, opts: { lessons?: string[], at?: number, seenTips?: string[], shortcuts?: boolean }) {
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

const said = (page: Page) => page.evaluate(() => (window as unknown as { said: string[] }).said.slice())
/** What was heard, in order, as the item each sound was: its clip if it has one, else the words the voice read. */
const heard = async (page: Page, sounds: { id: string, text: RegExp | string }[]) => {
  const log = await said(page)
  return log.map((entry, i) => {
    const sound = sounds[i]
    if (!sound) return entry
    if (entry === `clip:${sound.id}`) return sound.id
    const text = entry.replace(/^say:/, '')
    return entry.startsWith('say:') && (typeof sound.text === 'string' ? text === sound.text : sound.text.test(text)) ? sound.id : entry
  })
}
/** Settings are saved 0.3 s after a change. */
const seenTips = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem('tag:v1:settings') ?? '{"data":{}}').data.seenTips ?? [])
/** The app has started in the browser (a prerendered page shows before it does). */
const started = (page: Page) => page.waitForLoadState('networkidle')

test('the set page lists its items in lesson order, without a second row of links', async ({ page }) => {
  await page.goto('/lessons/set-1')
  await expect(page.locator('main .lede')).toHaveText('ก อา ข ค ง จ อะ')
  await expect(page.locator('main .lede [lang="th"]')).toHaveCount(1)
  await expect(page.locator('main a[href*="/explore/"]')).toHaveCount(0)
  const lessons = await page.locator('.unit__lessons .unit__name').allInnerTexts()
  expect(lessons.map(l => l.split(' ')[0])).toEqual(['ก', 'อา', 'ข', 'ค', 'ง', 'จ', 'อะ'])
})

test('a whole lesson can be done from the keyboard, and the set\'s last lesson suggests stopping', async ({ page }) => {
  test.setTimeout(150_000)
  await fakeThaiVoice(page)
  const set1 = ['ko_kai', 'sara_aa', 'kho_khai', 'kho_khwai', 'ngo_ngu', 'cho_chan'].map(id => `set-1/${id}`)
  await seed(page, { lessons: set1, at: Date.now() - 60_000, seenTips: ['card-letter'] })
  await page.goto('/lessons/set-1/sara_a')
  const main = page.locator('main')
  for (let move = 0; move < 150; move++) {
    const screen = (await main.innerText()).replace(/\s+/g, ' ')
    // Answers here are pressed at random: if the new vowel needs practice, Enter takes Practise it again first.
    if (screen.includes('Lesson complete') && !screen.includes('needs a little more practice')) break
    if (screen.includes('Lesson complete')) {
      await page.keyboard.press('Enter')
      await page.waitForTimeout(700)
      continue
    }
    const tip = page.getByRole('dialog', { name: /./ }).filter({ hasText: /Tip \d of/ })
    const card = main.locator('.vowel-card, .letter-card')
    if (await tip.count()) await page.keyboard.press('Enter')
    else if (await main.locator('.target__part--current').count()) {
      const char = await main.locator('.target').evaluate((target) => {
        const current = target.querySelector('.target__part--current')!
        const typed = current.querySelector('.target__typed')?.textContent ?? ''
        const pending = current.querySelector('.target__pending')?.textContent ?? ''
        return (current.textContent ?? '').slice(pending.length + typed.length).replace(' ', ' ')[0]!
      })
      const key = keyForChar(char)!
      await page.keyboard.press(key.shift ? `Shift+${key.code}` : key.code)
      continue
    }
    else if (await card.count()) {
      // The card: R to hear it (Continue waits for that), then Enter.
      const proceed = main.getByRole('button', { name: /^Continue/ })
      if (await proceed.isDisabled()) await page.keyboard.press('KeyR')
      else await page.keyboard.press('Enter')
    }
    // An answer (1), or any key once Next is up (X), or any key to start typing.
    else if (await main.getByText(/or press any key/).count()) await page.keyboard.press('KeyX')
    else await page.keyboard.press('Digit1')
    await page.waitForTimeout(700)
  }
  await expect(main.getByText('Lesson complete')).toBeVisible()
  // The set's last lesson: a good place to stop, with set practice suggested for tomorrow.
  await expect(main.getByText(/a good place to stop/)).toBeVisible()
  await expect(main.getByRole('link', { name: /Set practice now/ })).toBeVisible()
  await page.waitForTimeout(700)
  await page.keyboard.press('Enter')
  await expect(page).toHaveURL(/\/lessons\/set-1$/)
  await expect(page.getByText(/Best done tomorrow/)).toBeVisible()
  // The vowel card's tips came up (only the letter card's were seen), and were stepped through with Enter.
  await expect.poll(() => seenTips(page)).toContain('card-vowel')
})

test('Best done tomorrow only shows on the day the lessons were finished', async ({ page }) => {
  const set1 = ['ko_kai', 'sara_aa', 'kho_khai', 'kho_khwai', 'ngo_ngu', 'cho_chan', 'sara_a'].map(id => `set-1/${id}`)
  await seed(page, { lessons: set1, at: Date.now() - 2 * DAY })
  await page.goto('/lessons/set-1')
  await expect(page.getByRole('link', { name: 'Start set practice' })).toBeVisible()
  await expect(page.getByText(/Best done tomorrow/)).toHaveCount(0)
})

test('R plays the card, Play all plays a vowel and its words in turn, and keys work with the Thai layout on', async ({ page }) => {
  await fakeThaiVoice(page)
  // Nothing learned yet, so the lesson starts at the card (no warm-up).
  await seed(page, { seenTips: ['card-letter', 'card-vowel'] })
  await page.goto('/lessons/set-1/sara_aa')
  const proceed = page.getByRole('button', { name: /^Continue/ })
  await expect(proceed).toBeDisabled()
  // Enter waits until the card has been heard.
  await page.keyboard.press('Enter')
  await expect(proceed).toBeDisabled()
  // R, sent as the Thai layout sends it (the R key types พ there).
  await page.locator('body').dispatchEvent('keydown', { code: 'KeyR', key: 'พ', bubbles: true })
  await expect(proceed).toBeEnabled()
  // The vowel's name (its clip, or สะหระ อา from the voice), then each example word, one after another.
  const words = await page.locator('.vowel-card__word').allInnerTexts()
  expect(words.length).toBeGreaterThan(1)
  const sounds = [{ id: 'sara_aa', text: /อา/ }, ...words.map(w => ({ id: phraseId(w), text: w }))]
  await expect.poll(() => heard(page, sounds), { timeout: 8000 }).toEqual(sounds.map(s => s.id))

  // The button: Play all again, then Stop part-way.
  await page.getByRole('button', { name: /^Play all/ }).click()
  await expect(page.getByRole('button', { name: /^Stop/ })).toBeVisible()
  await page.getByRole('button', { name: /^Stop/ }).click()
  await expect(page.getByRole('button', { name: /^Play all/ })).toBeVisible()

  // Enter on a focused button is that button's own (it played again). From elsewhere, Enter continues to the
  // Vowel Match, where 1 answers, sent as the Thai layout sends it (the 1 key types ๅ).
  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur())
  await page.keyboard.press('Enter')
  await expect(page.locator('.vowel-card')).toHaveCount(0)
  const options = page.locator('main .options')
  await expect(options).toBeVisible()
  await page.locator('body').dispatchEvent('keydown', { code: 'Digit1', key: 'ๅ', bubbles: true })
  await expect(page.locator('main').getByText(/or press any key/)).toBeVisible()
})

test('the first card\'s tips: keys step through them, Don\'t show tips again ends them, Settings brings them back', async ({ page }) => {
  await seed(page, {})
  await page.goto('/lessons/set-1/ko_kai')
  const tips = page.getByRole('dialog').filter({ hasText: /Tip \d of 5/ })
  await expect(tips).toBeVisible()
  await expect(tips.getByRole('heading', { name: 'The letter and its picture' })).toBeFocused()
  await expect(page.locator('.coach-target')).toHaveCount(1)
  await expect(page.locator('.letter-card__hero')).toHaveClass(/coach-target/)

  await page.waitForTimeout(100)
  await page.keyboard.press('Enter')
  await expect(tips.getByText('Tip 2 of 5')).toBeVisible()
  await expect(page.locator('.letter-card__title')).toHaveClass(/coach-target/)
  await page.keyboard.press('ArrowRight')
  await expect(tips.getByText('Tip 3 of 5')).toBeVisible()
  await page.keyboard.press('ArrowLeft')
  await expect(tips.getByText('Tip 2 of 5')).toBeVisible()
  // The sounds tip outlines both the start and the end sound.
  await page.keyboard.press('ArrowRight')
  await page.keyboard.press('ArrowRight')
  await expect(page.locator('.coach-target')).toHaveCount(2)

  // The panel never covers the part it's about.
  const panel = await tips.boundingBox()
  const target = await page.locator('.coach-target').last().boundingBox()
  expect(target!.y + target!.height).toBeLessThanOrEqual(panel!.y)

  await tips.getByRole('button', { name: 'Don\'t show tips again' }).click()
  await expect(tips).toHaveCount(0)
  await expect(page.locator('.coach-target')).toHaveCount(0)
  await expect.poll(() => seenTips(page)).toEqual(expect.arrayContaining(['card-letter', 'card-vowel']))

  await page.reload()
  await expect(page.locator('.letter-card')).toBeVisible()
  await expect(tips).toHaveCount(0)

  await page.goto('/settings')
  await page.getByRole('button', { name: 'Show tips again' }).click()
  await expect(page.getByText('Tips will show again.')).toBeVisible()
  await expect.poll(() => seenTips(page)).toEqual([])
  await page.goto('/lessons/set-1/ko_kai')
  await expect(tips).toBeVisible()
  // Esc closes them for this card only.
  await page.keyboard.press('Escape')
  await expect(tips).toHaveCount(0)
  await expect.poll(() => seenTips(page)).toEqual(['card-letter'])
})

test('the tips draw with the card, not after it (a later panel became the page\'s largest paint: LCP 4.9 s)', async ({ page }) => {
  // Stage 6.3.2: the tips' code loaded separately, after the card, on a slow phone a second later.
  await page.addInitScript(() => {
    const seen: Record<string, number> = {}
    ;(window as unknown as { seen: Record<string, number> }).seen = seen
    new MutationObserver(() => {
      for (const sel of ['.letter-card', '.coach']) if (!seen[sel] && document.querySelector(sel)) seen[sel] = performance.now()
    }).observe(document, { childList: true, subtree: true })
  })
  // Scripts arrive 400 ms late, as on a phone's connection, so code fetched after the card would show here.
  await page.route('**/_nuxt/**/*.js', async (route) => {
    await new Promise(resolve => setTimeout(resolve, 400))
    await route.continue()
  })
  await seed(page, {})
  await page.goto('/lessons/set-1/ko_kai')
  await expect(page.locator('.coach')).toBeVisible()
  const seen = await page.evaluate(() => (window as unknown as { seen: Record<string, number> }).seen)
  expect(seen['.coach']! - seen['.letter-card']!).toBeLessThan(50)
})

test('concept slides: Enter and → go on, ← goes back, and each slide\'s title takes focus', async ({ page }) => {
  await page.goto('/lessons/concept-1/final_sounds')
  const title = page.locator('.slides__title')
  const first = await title.innerText()
  await page.waitForTimeout(700)
  await page.keyboard.press('Enter')
  await expect(title).not.toHaveText(first)
  await expect(title).toBeFocused()
  const second = await title.innerText()
  await page.keyboard.press('ArrowLeft')
  await expect(title).toHaveText(first)
  await page.keyboard.press('ArrowRight')
  await expect(title).toHaveText(second)
})

test('Keyboard basics: Enter goes through the slides to the typing', async ({ page }) => {
  await page.goto('/lessons/keyboard/home-position')
  await expect(page.locator('.slides__title')).toBeVisible()
  await page.waitForTimeout(700)
  for (let i = 0; i < 6 && await page.locator('.slides__title').count(); i++) {
    await page.keyboard.press('Enter')
    await page.waitForTimeout(100)
  }
  await expect(page.locator('.target')).toBeVisible()
  await started(page)
  // While typing, the shortcut keys are letters: R and 1 type, and ? doesn't open the list.
  await page.keyboard.press('Shift+Slash')
  await expect(page.getByRole('dialog', { name: 'Keyboard shortcuts' })).toBeHidden()
})

test('? lists the shortcuts; with shortcuts off in Settings, single keys do nothing', async ({ page }) => {
  await page.goto('/lessons/set-1')
  await started(page)
  await page.keyboard.press('Shift+Slash')
  const list = page.getByRole('dialog', { name: 'Keyboard shortcuts' })
  await expect(list).toBeVisible()
  await expect(list.getByText('Choose an answer, by its number')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(list).toBeHidden()
  // The footer offers it too.
  await page.locator('footer').getByRole('button', { name: 'Keyboard shortcuts' }).click()
  await expect(list).toBeVisible()
  await list.getByRole('button', { name: 'Close' }).click()

  await page.goto('/settings')
  await page.getByLabel('Keyboard shortcuts in lessons and games').uncheck()
  await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('tag:v1:settings') ?? '{"data":{}}').data.keyboardShortcuts)).toBe(false)
  await page.goto('/lessons/concept-1/final_sounds')
  const title = page.locator('.slides__title')
  const first = await title.innerText()
  await page.waitForTimeout(700)
  await page.keyboard.press('Enter')
  await page.keyboard.press('ArrowRight')
  await page.keyboard.press('Shift+Slash')
  await expect(title).toHaveText(first)
  await expect(list).toBeHidden()
  // The buttons still work from the keyboard: Tab to Next, Enter.
  await page.getByRole('button', { name: /^Next/ }).focus()
  await page.keyboard.press('Enter')
  await expect(title).not.toHaveText(first)
})
