import { expect, test, type Page } from '@playwright/test'
import { completeIntroScreen, completeSlide, SLIDES_WALK_MS, fakeThaiVoice, INTRO_WALK_MS, seed } from './support'

// Stage 6.4: the introduction (How Thai writing works) on the path, by touch, and the new concept screens at
// phone sizes.

test.beforeEach(() => test.skip(test.info().project.name !== 'chromium', 'behaviour at set sizes: one engine'))

/** How far the page reaches past the screen's right edge, in pixels (0: nothing to scroll sideways). */
const sideways = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)

test('a new learner starts with the introduction, then goes on to Keyboard basics', async ({ page }) => {
  test.setTimeout(INTRO_WALK_MS)
  await fakeThaiVoice(page)
  await page.goto('/lessons')
  await page.waitForLoadState('networkidle')
  await page.getByRole('link', { name: 'Start from lesson 1' }).click()
  await expect(page).toHaveURL(/\/lessons\/intro\/how-thai-works/)
  await expect(page.getByRole('heading', { name: '44 letters, each with a name' })).toBeVisible()
  // Next waits for each screen: before its sounds and task, it's disabled.
  await expect(page.getByRole('button', { name: /^Next/ })).toBeDisabled()
  for (let n = 1; n <= 6; n++) {
    await completeIntroScreen(page, n)
    await page.getByRole('button', { name: n < 6 ? /^Next/ : /^Continue/ }).click()
  }
  await expect(page.getByText('Next comes Keyboard basics')).toBeVisible()
  await expect(page.getByText(/\d+%/)).toHaveCount(0)
  await page.getByRole('link', { name: /^Next lesson/ }).click()
  await expect(page).toHaveURL(/\/lessons\/keyboard\/home-position/)
})

test('the introduction can be skipped, and opened again from the footer', async ({ page }) => {
  await seed(page, { lessons: ['set-1/ko_kai'] })
  await page.goto('/lessons/intro/how-thai-works')
  await page.getByRole('button', { name: 'Skip the introduction' }).click()
  await expect(page.getByRole('heading', { name: 'Lesson complete' })).toBeVisible()
  await page.goto('/about')
  await page.getByRole('contentinfo').getByRole('link', { name: 'How Thai writing works' }).click()
  await expect(page.getByRole('heading', { name: '44 letters, each with a name' })).toBeVisible()
})

for (const size of [{ width: 320, height: 640 }, { width: 375, height: 548 }]) {
  test.describe(`${size.width} × ${size.height}`, () => {
    test.use({ viewport: size, hasTouch: true, isMobile: true })

    test('every introduction screen fits across, and a vowel can be dragged onto ก', async ({ page }) => {
      test.setTimeout(INTRO_WALK_MS)
      await fakeThaiVoice(page)
      await page.goto('/lessons/intro/how-thai-works')
      for (let n = 1; n <= 6; n++) {
        await expect(page.locator('.intro__title')).toBeVisible()
        expect(await sideways(page), `screen ${n}`).toBeLessThanOrEqual(0)
        if (n === 3) {
          const chip = page.locator('.intro__chip').first()
          const target = page.locator('.intro__target')
          await target.scrollIntoViewIfNeeded()
          const from = (await chip.boundingBox())!
          const to = (await target.boundingBox())!
          await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2)
          await page.mouse.down()
          await page.mouse.move(to.x + to.width / 2, to.y + to.height / 2, { steps: 8 })
          await page.mouse.up()
          await expect(target).toHaveText('กา')
        }
        if (n < 6) {
          await completeIntroScreen(page, n)
          await page.getByRole('button', { name: /^Next/ }).click()
        }
      }
    })

    test('the tone rule card and its questions fit across', async ({ page }) => {
      test.setTimeout(SLIDES_WALK_MS)
      await page.goto('/lessons/concept-1/tone_rules')
      for (let i = 0; i < 3; i++) {
        await completeSlide(page)
        await page.getByRole('button', { name: /^Next/ }).click()
      }
      await expect(page.locator('.slides__table')).toBeVisible()
      expect(await sideways(page)).toBeLessThanOrEqual(0)
      await page.getByRole('button', { name: /^Next/ }).click()
      await expect(page.locator('.slides__question')).toHaveCount(3)
      expect(await sideways(page)).toBeLessThanOrEqual(0)
    })
  })
}
