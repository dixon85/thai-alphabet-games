import { expect, test, type Page } from '@playwright/test'
import { fakeThaiVoice, seed } from './support'

// Stage 6.4.4: every kind of lesson follows the same button and shortcut rules.
// - The main button waits (disabled, with a line saying what's left) until the screen's sounds have been heard,
//   its questions answered, and nothing is playing; a screen with nothing to hear or answer doesn't wait.
// - Enter presses it, and does nothing while it waits.
// - R plays the screen's sound, or all of them in turn.
// - The last button says Practise it only when practice follows; otherwise Continue.

test.beforeEach(() => test.skip(test.info().project.name !== 'chromium', 'the same rules, one engine'))

const said = (page: Page) => page.evaluate(() => (window as unknown as { said: string[] }).said.length)
const main = (page: Page) => page.locator('main')
const mainButton = (page: Page) => main(page).getByRole('button', { name: /^(Next|Continue|Practise it)/ }).last()
const title = (page: Page) => main(page).locator('h2').first().innerText()

/** The rules on the screen showing now, for a screen that has sounds. */
async function waitsThenR(page: Page, what: string) {
  const button = mainButton(page)
  await expect(button, `${what}: waits`).toBeDisabled()
  await expect(main(page).locator('#card-hint, #slides-wait, #intro-wait'), `${what}: says why`).toBeVisible()
  const before = await title(page)
  await page.keyboard.press('Enter')
  await page.waitForTimeout(300)
  expect(await title(page), `${what}: Enter waits too`).toBe(before)
  const heard = await said(page)
  await page.keyboard.press('KeyR')
  await expect.poll(() => said(page), { message: `${what}: R plays` }).toBeGreaterThan(heard)
}

// A Thai voice, and (but for the tips test) the card tips already seen.
test.beforeEach(async ({ page }) => {
  await fakeThaiVoice(page, 150)
  if (!test.info().title.startsWith('with the card tips')) await seed(page, { seenTips: ['card-letter', 'card-vowel'] })
})

test('a letter card and a vowel set\'s card', async ({ page }) => {
  for (const path of ['/lessons/set-1/ko_kai', '/lessons/vowels-a/sara_iia']) {
    await page.goto(path)
    await expect(mainButton(page)).toBeVisible()
    await waitsThenR(page, path)
    await expect(mainButton(page)).toBeEnabled({ timeout: 10_000 })
  }
})

test('the introduction', async ({ page }) => {
  await page.goto('/lessons/intro/how-thai-works')
  await waitsThenR(page, 'introduction screen 1')
  await expect(mainButton(page)).toBeEnabled({ timeout: 10_000 })
  await page.keyboard.press('Enter')
  await expect(main(page).getByRole('heading', { name: 'Why the names matter' })).toBeVisible()
})

test('Keyboard basics, whose slides have nothing to wait for', async ({ page }) => {
  await page.goto('/lessons/keyboard/home-position')
  await expect(mainButton(page)).toBeEnabled()
  await expect(main(page).locator('#slides-wait')).toHaveCount(0)
})

test('a concept lesson: each slide waits, and it ends with Continue when nothing follows', async ({ page }) => {
  await page.goto('/lessons/concept-1/live_dead')
  for (let n = 1; n <= 3; n++) {
    await waitsThenR(page, `slide ${n}`)
    await expect(mainButton(page)).toBeEnabled({ timeout: 10_000 })
    await page.keyboard.press('Enter')
  }
  // Work one out: waits for every answer.
  await expect(main(page).locator('#slides-wait')).toHaveText('Answer each question first.')
  const questions = main(page).locator('.slides__question')
  for (let i = 0; i < await questions.count(); i++) await questions.nth(i).getByRole('button').first().click()
  await expect(mainButton(page)).toBeEnabled({ timeout: 10_000 })
  await expect(mainButton(page)).toHaveText(/^Continue/)
})

test('Final sounds before any letter is learned ends with Continue, then Lesson complete', async ({ page }) => {
  await page.goto('/lessons/concept-1/final_sounds')
  for (let n = 1; n <= 5; n++) {
    const examples = await main(page).locator('.slides__examples li').count()
    if (examples) {
      await page.keyboard.press('KeyR')
    }
    const questions = main(page).locator('.slides__question')
    for (let i = 0; i < await questions.count(); i++) await questions.nth(i).getByRole('button').first().click()
    await expect(mainButton(page)).toBeEnabled({ timeout: 10_000 })
    if (n === 5) await expect(mainButton(page)).toHaveText(/^Continue/)
    await mainButton(page).click()
  }
  await expect(main(page).getByText('Lesson complete')).toBeVisible()
})

test('with the card tips showing, Continue waits for Got it as well as the name', async ({ page }) => {
  await seed(page, { seenTips: [] })
  await page.goto('/lessons/set-1/ko_kai')
  const tips = page.getByRole('dialog').filter({ hasText: /Tip 1 of 5/ })
  await expect(tips).toBeVisible()
  await expect(mainButton(page)).toBeDisabled()
  await expect(main(page).locator('#card-hint')).toHaveText('Finish the tips (Got it, or turn them off), and play the name.')
  await page.getByRole('button', { name: 'Hear the name', exact: true }).click()
  await expect(main(page).locator('#card-hint')).toHaveText('Finish the tips first (Got it), or turn them off.', { timeout: 10_000 })
  await expect(mainButton(page)).toBeDisabled()
  for (let i = 0; i < 5; i++) await page.getByRole('dialog').getByRole('button', { name: /^(Next tip|Got it)/ }).click()
  await expect(mainButton(page)).toBeEnabled()
})
