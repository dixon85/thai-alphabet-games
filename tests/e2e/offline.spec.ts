import { expect, test } from '@playwright/test'

// Installable and offline (Stage 5.4): after one visit, every page works with no connection.
// Chromium only: Playwright drives service workers fully only there. Installing on each platform is checked by hand.
test.use({ serviceWorkers: 'allow' })

test.describe('offline', () => {
  test.skip(({ browserName }) => browserName !== 'chromium', 'Service workers are driven in Chromium only')

  test('the site works with no connection after the first visit', async ({ page, context }) => {
    const errors: string[] = []
    page.on('pageerror', e => errors.push(e.message))

    // What the worker failed to fetch while installing, to say why if it gives up (it throws inside the worker,
    // where the test can't see the error; its requests are visible here in Chromium).
    const workerFailures: string[] = []
    context.on('response', (r) => {
      if (r.request().serviceWorker() && !r.ok()) workerFailures.push(`${r.status()} ${new URL(r.url()).pathname}`)
    })
    context.on('requestfailed', (r) => {
      if (r.serviceWorker()) workerFailures.push(`${r.failure()?.errorText} ${new URL(r.url()).pathname}`)
    })

    await page.goto('/')
    // The worker has cached the whole site and taken charge of this page (clients.claim). If its install fails,
    // say so at once with the reason, rather than wait for the test's time limit.
    const outcome = await page.evaluate(async () => {
      const sw = navigator.serviceWorker
      let reg: ServiceWorkerRegistration | undefined
      for (let waited = 0; !reg && waited < 15_000; waited += 100) {
        reg = await sw.getRegistration()
        if (!reg) await new Promise(resolve => setTimeout(resolve, 100))
      }
      if (!reg) return 'never registered'
      if (sw.controller) return 'ok'
      return new Promise<string>((resolve) => {
        sw.addEventListener('controllerchange', () => resolve('ok'), { once: true })
        const worker = reg.installing ?? reg.waiting
        worker?.addEventListener('statechange', () => {
          if (worker.state === 'redundant') resolve('install failed')
        })
      })
    })
    expect(outcome, `the service worker didn't take charge (${outcome}): ${workerFailures.join(', ') || 'no failed request seen'}`).toBe('ok')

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
