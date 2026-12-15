import { expect, test, type Page } from '@playwright/test'
import { fakeThaiVoice, seed } from './support'

// Stage 6.4, from testing 6.3 on a phone:
// - the card tips' panel sits on the side away from the part it's about, and scrolls only when it must;
// - keys are mentioned only where a keyboard is likely (a computer, or a tablet once a key is pressed);
// - Play all rings what's playing; reset brings the tips back; "Don't show tips again" says how to undo it.

test.beforeEach(() => test.skip(test.info().project.name !== 'chromium', 'behaviour at set sizes: one engine'))

const settingsTips = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem('tag:v1:settings') ?? '{"data":{}}').data.seenTips ?? [])

/** Steps through every tip; for each, the outlined part is fully on screen and clear of the panel. */
async function checkEveryTip(page: Page, total: number) {
  const tips = page.getByRole('dialog').filter({ hasText: /Tip \d of/ })
  const sides = new Set<string>()
  for (let n = 1; n <= total; n++) {
    await expect(tips.getByText(`Tip ${n} of ${total}`)).toBeVisible()
    // Wait for the scroll (smooth with animations on) to settle.
    await expect.poll(async () => page.evaluate(() => window.scrollY), { intervals: [150, 150, 150] }).toBe(await page.evaluate(async () => {
      await new Promise(resolve => setTimeout(resolve, 600))
      return window.scrollY
    }))
    const report = await page.evaluate(() => {
      const panel = document.querySelector('.coach')!.getBoundingClientRect()
      const parts = [...document.querySelectorAll('[data-coach-target]')].map(el => el.getBoundingClientRect())
      const top = Math.min(...parts.map(b => b.top))
      const bottom = Math.max(...parts.map(b => b.bottom))
      const side = document.querySelector('.coach')!.classList.contains('coach--top') ? 'top' : 'bottom'
      const clear = side === 'bottom' ? bottom <= panel.top + 1 : top >= panel.bottom - 1
      return { side, onScreen: top >= -1 && bottom <= window.innerHeight + 1, clear, parts: parts.length, text: document.querySelector('.coach__body')!.textContent }
    })
    expect(report.parts, `tip ${n}: something outlined`).toBeGreaterThan(0)
    expect(report.onScreen, `tip ${n}: the outlined part is on screen`).toBe(true)
    expect(report.clear, `tip ${n}: the panel (${report.side}) doesn't cover the part`).toBe(true)
    // A touch screen: no keys in the tip ("or R", "(R)").
    expect(report.text, `tip ${n} mentions a key`).not.toMatch(/\bR\b/)
    sides.add(report.side)
    if (n < total) await tips.getByRole('button', { name: /^Next tip/ }).click()
  }
  return sides
}

// 384 × 667: a tester's Galaxy A05s in Chrome with its bars showing (779 tall with them hidden).
for (const size of [{ width: 375, height: 548 }, { width: 384, height: 667 }, { width: 360, height: 640 }, { width: 320, height: 640 }]) {
  test.describe(`a phone, ${size.width} × ${size.height}`, () => {
    test.use({ viewport: size, hasTouch: true, isMobile: true })

    test('every card tip points at a part that is on screen and clear of the panel, which switches sides', async ({ page }) => {
      // Two lessons and nine tips, each waiting for its scroll to settle (at least 600 ms): about 15 s alone, so
      // more than the default 30 s when several test browsers share the machine (Stage 6.5.1).
      test.slow()
      await fakeThaiVoice(page)
      await seed(page, {})
      await page.goto('/lessons/set-1/ko_kai')
      const letterSides = await checkEveryTip(page, 5)
      // On the SE, the picture and name are near the top (panel at the bottom), the sounds and key lower (panel at
      // the top). Taller screens may fit every part above a bottom panel, and then it stays there.
      if (size.height === 548) expect([...letterSides].sort()).toEqual(['bottom', 'top'])
      else expect(letterSides.has('bottom')).toBe(true)

      await page.goto('/lessons/set-1/sara_aa')
      await checkEveryTip(page, 4)
    })

    test('no keys are mentioned through a lesson until a key is pressed', async ({ page }) => {
      await fakeThaiVoice(page)
      await seed(page, { seenTips: ['card-letter', 'card-vowel'] })
      await page.goto('/lessons/set-1/ko_kai')
      const main = page.locator('main')
      await expect(page.locator('.letter-card')).toBeVisible()
      const keyText = /press any key|R to listen|or press|Enter to continue/
      await expect(main.locator('.key-hint:visible')).toHaveCount(0)
      await expect(main.getByText(keyText)).toBeHidden()
      // The card, then a quiz question: no number keys on the answers.
      await page.getByRole('button', { name: 'Hear the name' }).click()
      await page.getByRole('button', { name: /^Continue/ }).click()
      await expect(main.locator('.options')).toBeVisible()
      await expect(main.locator('.option__key:visible')).toHaveCount(0)
      await main.locator('.option').first().click()
      await expect(main.getByRole('button', { name: /^Next/ })).toBeVisible()
      await expect(main.getByText('or press any key')).toBeHidden()

      // A Bluetooth keyboard, or a keyboard case: after a real key press, the hints appear.
      await page.keyboard.press('Shift')
      await expect(main.getByText('or press any key')).toBeVisible()
      await expect(main.locator('.option__key:visible').first()).toBeVisible()
    })

    test('a game page\'s How to play and the footer leave keys out', async ({ page }) => {
      await page.goto('/games/sound-quiz')
      await page.waitForLoadState('networkidle')
      await page.locator('summary').filter({ hasText: 'How to play' }).click()
      await expect(page.getByText('Choose an answer with a click or a tap.')).toBeVisible()
      await expect(page.getByText(/number keys/)).toBeHidden()
      await expect(page.locator('footer').getByRole('button', { name: 'Keyboard shortcuts' })).toBeHidden()
      await expect(page.getByText('or press Enter')).toBeHidden()
    })
  })
}

test.describe('a computer', () => {
  test('keys are shown from the start, in hints and How to play', async ({ page }) => {
    await seed(page, { seenTips: ['card-letter', 'card-vowel'] })
    await page.goto('/lessons/set-1/ko_kai')
    await expect(page.locator('main .key-hint:visible').first()).toBeVisible()
    await page.goto('/games/sound-quiz')
    await page.waitForLoadState('networkidle')
    await page.locator('summary').filter({ hasText: 'How to play' }).click()
    await expect(page.getByText(/number keys answer/)).toBeVisible()
    await expect(page.locator('footer').getByRole('button', { name: 'Keyboard shortcuts' })).toBeVisible()
  })

  test('with shortcuts off, shortcut hints go but Esc and Tab hints stay', async ({ page }) => {
    await seed(page, { shortcuts: false })
    await page.goto('/games/memory')
    await page.waitForLoadState('networkidle')
    await page.locator('summary').filter({ hasText: 'How to play' }).click()
    await expect(page.getByText(/Tab and turn it over with Enter/)).toBeVisible()
    await page.goto('/games/sound-quiz')
    await page.waitForLoadState('networkidle')
    await page.locator('summary').filter({ hasText: 'How to play' }).click()
    await expect(page.getByText(/number keys answer/)).toBeHidden()
  })

  test('Play all rings the vowel, then each word, then nothing', async ({ page }) => {
    // Each sound lasts 0.6 s, long enough to see the ring move.
    await fakeThaiVoice(page, 600)
    await seed(page, { seenTips: ['card-letter', 'card-vowel'] })
    await page.goto('/lessons/set-1/sara_aa')
    await page.getByRole('button', { name: /^Play all/ }).click()
    const ringed = () => page.evaluate(() => [...document.querySelectorAll('.now-playing')].map(el => el.classList.contains('vowel-card__form') ? 'vowel' : el.querySelector('.vowel-card__word')?.textContent ?? '?'))
    // In order: the vowel, then each word, one at a time.
    const order: string[] = []
    for (let i = 0; i < 60; i++) {
      const now = await ringed()
      expect(now.length, 'one thing ringed at a time').toBeLessThanOrEqual(1)
      if (now[0] && order.at(-1) !== now[0]) order.push(now[0])
      await page.waitForTimeout(80)
    }
    const words = await page.locator('.vowel-card__word').allInnerTexts()
    expect(order).toEqual(['vowel', ...words])
    await expect(page.locator('.now-playing')).toHaveCount(0)
    // The word being played is marked for screen readers too.
    await page.locator('.vowel-card__example').first().click()
    await expect(page.locator('.vowel-card__example[aria-current="true"]')).toHaveCount(1)
  })

  test('with reduced motion the ring stays still', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await fakeThaiVoice(page, 3000)
    await seed(page, { seenTips: ['card-letter', 'card-vowel'] })
    await page.goto('/lessons/set-1/sara_aa')
    await page.locator('.vowel-card__example').first().click()
    const ring = page.locator('.now-playing')
    await expect(ring).toHaveCount(1)
    const style = await ring.evaluate(el => ({ outline: getComputedStyle(el).outlineWidth, duration: getComputedStyle(el).animationDuration }))
    expect(style.outline).toBe('3px')
    expect(Number.parseFloat(style.duration)).toBeLessThan(0.01)
  })

  test('Reset progress brings the tips back and keeps the settings', async ({ page }) => {
    await page.addInitScript(() => {
      if (sessionStorage.getItem('seeded')) return
      sessionStorage.setItem('seeded', '1')
      localStorage.setItem('tag:v1:settings', JSON.stringify({ schemaVersion: 1, data: { seenTips: ['card-letter', 'card-vowel'], theme: 'dark' } }))
    })
    await page.goto('/settings')
    await page.getByLabel(/Type “reset” to confirm/).fill('reset')
    await page.getByRole('button', { name: 'Reset progress' }).click()
    await expect(page.getByText('Your progress has been reset.')).toBeVisible()
    await expect.poll(() => settingsTips(page)).toEqual([])
    const theme = await page.evaluate(() => JSON.parse(localStorage.getItem('tag:v1:settings')!).data.theme)
    expect(theme).toBe('dark')
    await page.goto('/lessons/set-1/ko_kai')
    await expect(page.getByRole('dialog').filter({ hasText: /Tip 1 of 5/ })).toBeVisible()
  })

  test('Don\'t show tips again says how to bring them back', async ({ page }) => {
    await seed(page, {})
    await page.goto('/lessons/set-1/ko_kai')
    await page.getByRole('button', { name: 'Don\'t show tips again' }).click()
    const line = page.getByRole('status').filter({ hasText: 'Tips are off.' })
    await expect(line).toBeVisible()
    // Still said when the lesson is opened again, and on the other card that had tips (อา), but not on a card
    // that never had them (Stage 6.4.2).
    await page.reload()
    await expect(line).toBeVisible()
    await page.goto('/lessons/set-1/sara_aa')
    await expect(page.locator('.vowel-card')).toBeVisible()
    await expect(line).toBeVisible()
    await page.goto('/lessons/set-1/kho_khai')
    await expect(page.locator('.letter-card')).toBeVisible()
    await expect(line).toHaveCount(0)
    await page.goto('/lessons/set-1/ko_kai')
    await line.getByRole('link', { name: 'Show tips again in Settings' }).click()
    await expect(page).toHaveURL(/\/settings#tips-again$/)
    await page.getByRole('button', { name: 'Show tips again' }).click()
    await page.goto('/lessons/set-1/ko_kai')
    await expect(page.getByRole('dialog').filter({ hasText: /Tip 1 of 5/ })).toBeVisible()
    await expect(line).toHaveCount(0)
  })

  test('Continue on a card waits until the name has finished playing', async ({ page }) => {
    // A long name (2.5 s), so the check while it plays can't miss it.
    await fakeThaiVoice(page, 2500)
    await seed(page, { seenTips: ['card-letter', 'card-vowel'] })
    await page.goto('/lessons/set-1/ko_kai')
    const go = page.getByRole('button', { name: /^Continue/ })
    await expect(go).toBeDisabled()
    await page.getByRole('button', { name: 'Hear the name', exact: true }).click()
    await expect.poll(() => page.evaluate(() => (window as unknown as { said: string[] }).said.length), { intervals: [50] }).toBeGreaterThan(0)
    await expect(go).toBeDisabled()
    await expect(go).toBeEnabled({ timeout: 5000 })
  })
})

test.describe('on a phone', () => {
  test.use({ viewport: { width: 375, height: 548 }, hasTouch: true, isMobile: true })

  test('a lesson\'s letter card still names the key (no keyboard map to open there)', async ({ page }) => {
    await seed(page, { seenTips: ['card-letter', 'card-vowel'] })
    await page.goto('/lessons/set-1/ko_kai')
    await expect(page.locator('.letter-card__key')).toBeVisible()
    await expect(page.locator('.letter-card__key')).not.toBeEmpty()
  })
})
