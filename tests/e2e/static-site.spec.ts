import { expect, test, type Page } from '@playwright/test'

// Stage 5.1: the generated site on Cloudflare's static hosting. Every kind of page must load from its own
// address (a bookmark, a shared link, a refresh), the security policy must allow everything the app runs, and
// unknown addresses must get a real 404.

/** Collects console errors and uncaught exceptions. A Content-Security-Policy violation is a console error. */
function watchErrors(page: Page): string[] {
  const errors: string[] = []
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text())
  })
  page.on('pageerror', error => errors.push(error.message))
  return errors
}

/**
 * Waits until the app has started: the page is drawn and nothing is still loading (the translations, for
 * example, are fetched after the page's load event). Leaving or reloading earlier cancels those requests,
 * which WebKit reports as console errors ("… due to access control checks", then Nuxt's NUXT_E1005).
 */
async function appStarted(page: Page) {
  await expect(page.locator('main#main')).toBeVisible()
  await page.waitForLoadState('networkidle')
}

const pages = [
  { path: '/', kind: 'home (prerendered)' },
  { path: '/lessons', kind: 'learning path (prerendered)' },
  { path: '/lessons/set-1', kind: 'unit overview (prerendered)' },
  { path: '/lessons/set-1/ko_kai', kind: 'lesson (browser only)' },
  { path: '/lessons/set-1/practice', kind: 'set practice (browser only)' },
  { path: '/lessons/check', kind: 'placement check (browser only)' },
  { path: '/settings', kind: 'settings (browser only)' },
  { path: '/games/sound-quiz', kind: 'game (prerendered)' },
  { path: '/explore/letters/ko-kai', kind: 'letter explorer (prerendered)' },
  { path: '/about', kind: 'info page (prerendered)' },
  { path: '/review/voices', kind: 'choose a voice (trial builds only, browser only)' },
  { path: '/review/clips', kind: 'voice-clip check (trial builds only, browser only)' },
]

for (const { path, kind } of pages) {
  test(`${kind} loads directly at ${path} without errors`, async ({ page }) => {
    const errors = watchErrors(page)
    const response = await page.goto(path)
    expect(response?.status()).toBe(200)
    await appStarted(page)
    await expect(page).toHaveTitle(/Thai Alphabet/)
    expect(errors).toEqual([])
  })
}

test('a browser-only page survives a refresh', async ({ page }) => {
  const errors = watchErrors(page)
  await page.goto('/lessons/set-1/ko_kai')
  // Refresh a page that has finished starting, as a learner would, not one still loading.
  await appStarted(page)
  await page.reload()
  await expect(page).toHaveURL(/\/lessons\/set-1\/ko_kai$/)
  await appStarted(page)
  expect(errors).toEqual([])
})

test('an .html address redirects to the clean address', async ({ page }) => {
  const response = await page.goto('/settings.html')
  expect(response?.ok()).toBe(true)
  await expect(page).toHaveURL(/\/settings$/)
})

for (const path of ['/no-such-page', '/lessons/set-1/no-such-lesson']) {
  test(`an unknown address (${path}) gets a 404 and the not-found page`, async ({ page }) => {
    const response = await page.goto(path)
    expect(response?.status()).toBe(404)
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('We couldn\'t find that page')
  })
}

test('responses carry the security headers, and a non-domain build stays out of search results', async ({ page }) => {
  const response = await page.goto('/')
  const headers = response!.headers()
  expect(headers['content-security-policy']).toContain('script-src \'self\' \'sha256-')
  expect(headers['content-security-policy']).toContain('frame-ancestors \'none\'')
  expect(headers['x-content-type-options']).toBe('nosniff')
  expect(headers['x-robots-tag']).toBe('noindex')
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', /noindex/)
})
