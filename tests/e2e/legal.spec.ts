import { expect, test } from '@playwright/test'

// Privacy, terms and statistics (Stage 5.5). The tests build without NUXT_PUBLIC_UMAMI_WEBSITE_ID, so statistics
// are off: no script, nothing allowed for it, no switch in Settings.

test('the privacy notice covers what the ICO asks, and says how to get in touch', async ({ page }) => {
  await page.goto('/privacy')
  const headings = await page.locator('h2').allTextContents()
  for (const h of ['Who we are', 'What stays on your device', 'Usage statistics', 'Our web host', 'Your rights', 'Contact']) expect(headings).toContain(h)
  await expect(page.locator('#usage-statistics')).toHaveText('Usage statistics') // Settings links here
  await expect(page.getByText(/Information Commissioner's Office/)).toBeVisible()
  await expect(page.locator('address')).toContainText('Ben Dixon')
  await expect(page.locator('address a')).toHaveAttribute('href', 'mailto:ben.dixon.dev@gmail.com')
  await expect(page.getByText(/^Last updated \d+ \w+ \d{4}\.$/)).toBeVisible()
})

test('the terms say who runs the site, and the footer links to both', async ({ page }) => {
  await page.goto('/terms')
  await expect(page.locator('h2')).toContainText(['Who we are', 'Tips', 'The law that applies', 'Contact'])
  const footer = page.locator('footer')
  await expect(footer.getByRole('link', { name: 'Privacy' })).toHaveAttribute('href', '/privacy')
  await expect(footer.getByRole('link', { name: 'Terms' })).toHaveAttribute('href', '/terms')
})

test('with statistics off, nothing of them is on the site', async ({ page, request }) => {
  const requests: string[] = []
  page.on('request', r => requests.push(r.url()))
  await page.goto('/settings')
  await page.waitForLoadState('networkidle')
  expect(await page.locator('script[data-website-id]').count()).toBe(0)
  expect(requests.filter(u => u.includes('umami'))).toEqual([])
  await expect(page.getByText('Usage statistics')).toHaveCount(0)
  expect((await request.get('/')).headers()['content-security-policy']).not.toContain('umami')
})
