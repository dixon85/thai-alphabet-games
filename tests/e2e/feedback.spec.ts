import { expect, test } from '@playwright/test'
import { hydrated } from './support'

// Stage 6.5: Report a problem on a trial build. The report goes to the site's own Worker (wrangler dev runs it
// here, with a local stand-in for Workers KV), so this is the whole path a tester's report takes.

test('a report is sent from an ordinary page, with a screenshot', async ({ page }) => {
  await page.goto('/about')
  await hydrated(page)
  await page.getByRole('button', { name: 'Report a problem' }).click()
  const form = page.getByRole('dialog', { name: 'Report a problem or an idea' })
  await form.getByLabel('The Thai or the wording is wrong').check()
  await form.getByLabel('What\'s wrong, and what should it say?').fill('Testing: the About page')
  // A 1×1 PNG, as a phone screenshot would be attached.
  const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64')
  await form.getByLabel('Screenshot (optional)').setInputFiles({ name: 'shot.png', mimeType: 'image/png', buffer: png })
  await form.getByRole('button', { name: 'Send report' }).click()
  await expect(form.getByRole('status')).toContainText('your report was sent')
  await form.getByRole('button', { name: 'Close' }).click()
  await expect(form).toBeHidden()
  // Focus goes back to the button that opened it.
  await expect(page.getByRole('button', { name: 'Report a problem' })).toBeFocused()
})

test('another site\'s page can\'t send reports', async ({ page, request }) => {
  await page.goto('/about')
  const res = await request.post('/api/feedback', { headers: { origin: 'https://elsewhere.example' }, multipart: { type: 'bug', message: 'x', context: '{}' } })
  expect(res.status()).toBe(403)
})

test('in a lesson the button sits in the bar, not over the lesson', async ({ page }) => {
  await page.goto('/lessons/set-1/ko_kai')
  await hydrated(page)
  const bar = page.locator('.bar')
  await expect(bar.getByRole('button', { name: 'Report a problem' })).toBeVisible()
  await expect(page.locator('.report-fab')).toHaveCount(0)
})

// Stage 6.5.4: the review pages send their marks to the Worker, as the problem form does.
test('the clip check sends what is done so far, with the reviewer\'s name', async ({ page }) => {
  await page.goto('/review/clips')
  await hydrated(page)
  test.skip(await page.getByText('There are no clips to check yet.').count() > 0, 'no recordings in this build')
  await page.locator('.verdict--ok').first().click()
  await page.getByLabel('Your name, sent with your marks').fill('Test reviewer')
  await page.getByRole('button', { name: 'Send what I\'ve done so far' }).click()
  await expect(page.locator('.review-send__status')).toContainText('reference')
  // Saved on this device too, so a reload keeps the mark, the name and when it was sent.
  await page.reload()
  await hydrated(page)
  await expect(page.locator('.review-send__status')).toContainText('reference')
  await expect(page.getByLabel('Your name, sent with your marks')).toHaveValue('Test reviewer')
})
