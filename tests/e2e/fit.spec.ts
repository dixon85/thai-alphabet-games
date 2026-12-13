import { expect, test, type Page } from '@playwright/test'

// Stage 6.4: "every game fits an iPhone SE in Safari while playing" (Functional spec), checked. The SE's page is
// 375 × 548 with Safari's bars showing. 320 px, the narrowest width the spec supports, is checked at 640 tall,
// as the other phone tests are: no supported phone is both 320 wide and 548 tall, and at that size Typing Dojo's
// practice text wraps to a third line about half the time. Before this, nothing checked the height at all, and
// Memory and Letter Rain scrolled by 15–21 px on an SE, Tone Calculator by 92 px at 320 wide.

test.beforeEach(() => test.skip(test.info().project.name !== 'chromium', 'layout at set sizes: one engine'))

const GAMES = ['sound-quiz', 'listening-quiz', 'vowel-match', 'class-sort', 'tone-calculator', 'memory', 'typing-dojo', 'letter-rain']

/** A stand-in Thai voice: without one the Listening Quiz shows its "no Thai voice" note instead of the game. */
async function thaiVoice(page: Page) {
  await page.addInitScript(() => {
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
    const synth = { speaking: false, pending: false, paused: false, onvoiceschanged: null, getVoices: () => [voice], speak: (u: Utterance) => setTimeout(() => u.onend?.(), 100), cancel() {}, pause() {}, resume() {}, addEventListener() {}, removeEventListener() {} }
    Object.defineProperty(window, 'speechSynthesis', { value: synth, configurable: true })
    Object.defineProperty(window, 'SpeechSynthesisUtterance', { value: Utterance, configurable: true })
  })
}

/** How far the page scrolls beyond the screen, in pixels (0: it fits, with nothing to scroll mid-game). */
const overflow = (page: Page) => page.evaluate(() => document.documentElement.scrollHeight - window.innerHeight)

for (const size of [{ width: 375, height: 548 }, { width: 320, height: 640 }]) {
  test.describe(`${size.width} × ${size.height}`, () => {
    test.use({ viewport: size, hasTouch: true, isMobile: true })

    for (const game of GAMES) {
      test(`${game} fits while playing`, async ({ page }) => {
        await thaiVoice(page)
        await page.goto(`/games/${game}`)
        // The page is prerendered: Start works once the app has started in the browser.
        await page.waitForLoadState('networkidle')
        await page.getByRole('button', { name: /Start$/ }).click()
        await expect(page.locator('.frame__ready')).toHaveCount(0)
        await page.waitForTimeout(300)
        expect(await overflow(page), `${game} scrolls`).toBeLessThanOrEqual(1)
      })
    }

    test('a lesson\'s card and its first game fit', async ({ page }) => {
      // A Thai voice, so the name can be played: Continue waits for that wherever a sound exists (with a recording
      // or a device voice), and goes straight on only when neither does (Stage 6.4: this test assumed the last).
      await thaiVoice(page)
      // Tips seen, so the card is measured on its own (the tips have their own test in keyboard.spec.ts).
      await page.addInitScript(() => localStorage.setItem('tag:v1:settings', JSON.stringify({ schemaVersion: 1, data: { seenTips: ['card-letter', 'card-vowel'] } })))
      await page.goto('/lessons/set-1/ko_kai')
      await expect(page.locator('.letter-card')).toBeVisible()
      expect(await overflow(page), 'the card scrolls').toBeLessThanOrEqual(1)
      await page.getByRole('button', { name: 'Hear the name', exact: true }).click()
      await page.getByRole('button', { name: /^Continue/ }).click()
      await expect(page.locator('.letter-card')).toHaveCount(0)
      await page.waitForTimeout(300)
      expect(await overflow(page), 'the first game scrolls').toBeLessThanOrEqual(1)
      // A card with a sound-alike too (Stage 6.4: "k, like ข").
      await page.goto('/lessons/set-1/kho_khwai')
      await expect(page.locator('.letter-card')).toBeVisible()
      expect(await overflow(page), 'ค\'s card scrolls').toBeLessThanOrEqual(1)
      // With tips turned off, ก's card also says so (Stage 6.4.2), above Continue and its "play first" hint.
      await page.addInitScript(() => localStorage.setItem('tag:v1:settings', JSON.stringify({ schemaVersion: 1, data: { seenTips: ['card-letter', 'card-vowel', 'card-tips-off'] } })))
      await page.goto('/lessons/set-1/ko_kai')
      await expect(page.getByText('Tips are off.')).toBeVisible()
      expect(await overflow(page), 'ก\'s card with the tips-off line scrolls').toBeLessThanOrEqual(1)
    })
  })
}
