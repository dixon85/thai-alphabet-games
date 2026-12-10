import { expect, test } from '@playwright/test'

// Installable and offline (Stage 5.4): after one visit, every page works with no connection.
// Chromium only: Playwright drives service workers fully only there. Installing on each platform is checked by hand.
test.use({ serviceWorkers: 'allow' })

test.describe('offline', () => {
  test.skip(({ browserName }) => browserName !== 'chromium', 'Service workers are driven in Chromium only')

  test('the site works with no connection after the first visit', async ({ page, context }) => {
    const errors: string[] = []
    page.on('pageerror', e => errors.push(e.message))

    await page.goto('/')
    // The worker has cached the whole site and taken charge of this page (clients.claim).
    await page.evaluate(async () => {
      await navigator.serviceWorker.ready
      if (!navigator.serviceWorker.controller) {
        await new Promise(resolve => navigator.serviceWorker.addEventListener('controllerchange', resolve, { once: true }))
      }
    })

    await context.setOffline(true)

    // The home page again, and pages never opened online, typed straight into the address bar.
    await page.reload()
    await expect(page.locator('h1')).toBeVisible()
    await page.goto('/explore/letters/ko-kai')
    await expect(page.locator('h1')).toContainText('ก')
    await page.goto('/settings/')
    await expect(page.locator('h1')).toHaveText('Settings')

    // Moving around inside the app.
    await page.goto('/games')
    await page.getByRole('link', { name: /Sound Quiz/ }).first().click()
    await expect(page).toHaveURL(/\/games\/sound-quiz/)
    await expect(page.locator('h1')).toContainText('Sound Quiz')

    // An address that isn't a page still gets the 404 page, with its status.
    const missing = await page.goto('/no-such-page')
    expect(missing?.status()).toBe(404)
    await expect(page.locator('h1')).toHaveText("We couldn't find that page")

    expect(errors).toEqual([])
  })
})

test('the app can be installed: manifest and icons', async ({ request }) => {
  const manifest = await (await request.get('/manifest.webmanifest')).json()
  expect(manifest).toMatchObject({ name: 'Thai Alphabet', start_url: '/', display: 'standalone' })
  expect(manifest.icons.some((i: { purpose: string }) => i.purpose === 'maskable')).toBe(true)
  // The app named by its own full address, for getInstalledRelatedApps (written by the build).
  expect(manifest.related_applications).toEqual([expect.objectContaining({ platform: 'webapp', id: expect.stringMatching(/^https?:\/\/[^/]+\/$/) })])
  for (const icon of [...manifest.icons.map((i: { src: string }) => i.src), '/apple-touch-icon.png']) {
    expect((await request.get(icon)).status(), icon).toBe(200)
  }
  const sw = await request.get('/sw.js')
  expect(sw.status()).toBe(200)
  expect(sw.headers()['cache-control']).toBe('no-cache')
})
