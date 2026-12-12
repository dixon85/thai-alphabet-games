import { expect, test } from '@playwright/test'

// Stage 6.2: the explorer and info pages are readable with JavaScript off (Non-functional spec → Compatibility):
// the prerendered page holds their content, and their links are ordinary links. Games need JavaScript.

test.beforeEach(() => test.skip(test.info().project.name !== 'chromium', 'the HTML is the same in every engine'))
test.use({ javaScriptEnabled: false })

const PAGES: [string, string, RegExp][] = [
  ['/explore/letters', 'Letter Explorer', /ก/],
  ['/explore/letters/ko-kai', 'ก', /chicken/i],
  ['/explore/vowels', 'Vowel Explorer', /อา/],
  ['/explore/vowels/sara-a', 'อะ', /short/i],
  ['/about', 'About', /Paiboon\+/],
  ['/privacy', 'Privacy', /Information Commissioner/],
  ['/terms', 'Terms of use', /law of England and Wales/],
  ['/accessibility', 'Accessibility', /WCAG/],
  ['/help/thai-voice', 'Add a Thai voice', /Text-to-speech/],
]

for (const [path, heading, content] of PAGES) {
  test(`${path} reads without JavaScript`, async ({ page }) => {
    await page.goto(path)
    await expect(page.getByRole('heading', { level: 1 })).toContainText(heading)
    await expect(page.locator('main')).toContainText(content)
    // Nothing waiting for the app to fill it in.
    await expect(page.locator('main [aria-busy="true"]')).toHaveCount(0)
  })
}

test('the letter pages link to each other without JavaScript', async ({ page }) => {
  await page.goto('/explore/letters')
  await page.locator('main').getByRole('link', { name: /ข/ }).first().click()
  await expect(page).toHaveURL(/\/explore\/letters\/kho-khai$/)
  await expect(page.getByRole('heading', { level: 1 })).toContainText('ข')
})
