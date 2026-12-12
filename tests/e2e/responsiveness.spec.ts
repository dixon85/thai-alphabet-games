import { expect, test, type Page } from '@playwright/test'

// Stage 6.2: how fast the app answers while playing (Non-functional spec → Performance), on a mid-range phone:
// the CPU slowed 4× (Lighthouse's mobile setting) at Lighthouse's phone size. The browser's Event Timing API
// gives each interaction's time from the press to the next frame on screen, which is what INP is made of. A lab
// run can't give INP itself (it's the slowest interaction of real visits), so these check the interactions that
// matter most:
// - a key press in Typing Dojo or Letter Rain shows on screen within 50 ms (one outlier allowed: expectQuickKeys);
// - answering a quiz shows its feedback within INP's 200 ms;
// - Letter Rain's letters fall at 60 frames a second.
// Starting a game renders the whole board at once; that click is measured and reported as an annotation, not
// held to a limit.

// Runs in the 'timing' project (Chromium, after every other test, alone: playwright.config.ts).
test.beforeEach(() => test.skip(test.info().project.name !== 'timing', 'measured alone, in the timing project'))
test.use({ viewport: { width: 412, height: 823 } })
// One at a time, so the tests don't slow each other down.
test.describe.configure({ mode: 'serial' })

/** Starts recording interactions before the page's own scripts run. */
async function recordInteractions(page: Page) {
  await page.addInitScript(() => {
    const w = window as unknown as { interactions: [string, number][] }
    w.interactions = []
    new PerformanceObserver((list) => {
      for (const e of list.getEntries() as (PerformanceEntry & { interactionId?: number })[]) {
        if (e.interactionId) w.interactions.push([e.name, e.duration])
      }
    }).observe({ type: 'event', durationThreshold: 16, buffered: true } as PerformanceObserverInit)
  })
}

/** The interactions since the last call, as [event, milliseconds]. Durations are rounded to 8 ms by the browser. */
const takeInteractions = (page: Page) => page.evaluate(() => (window as unknown as { interactions: [string, number][] }).interactions.splice(0))

/** Opens a game, slows the CPU as on a mid-range phone, and starts it. Returns the Start click's interactions. */
async function startGame(page: Page, game: string) {
  await page.goto(`/games/${game}`)
  await page.waitForLoadState('networkidle')
  const cdp = await page.context().newCDPSession(page)
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 })
  await page.getByRole('button', { name: 'Start', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Start', exact: true })).toBeHidden()
  await page.waitForTimeout(500)
  return takeInteractions(page)
}

const slowest = (list: [string, number][]) => Math.max(0, ...list.map(([, d]) => d))

/**
 * Every key press within 50 ms, allowing one up to 100 ms: a test machine running other work (CI) can delay a
 * single frame, which isn't the app's doing. Two slow keys, or one very slow, is.
 */
function expectQuickKeys(keys: [string, number][]) {
  expect(keys.length, 'key presses recorded').toBeGreaterThan(3)
  const times = keys.map(([, d]) => d).sort((a, b) => b - a)
  expect(times[0], 'slowest key press, ms').toBeLessThanOrEqual(100)
  expect(times[1], 'second-slowest key press, ms').toBeLessThanOrEqual(50)
}

test('a key press in Typing Dojo shows within 50 ms', async ({ page }) => {
  await recordInteractions(page)
  const start = await startGame(page, 'typing-dojo')
  // Right and wrong keys alike: each changes what's on screen.
  for (const key of ['KeyD', 'KeyA', 'KeyK', 'Space', 'KeyD', 'KeyF', 'KeyJ', 'KeyS']) {
    await page.keyboard.press(key)
    await page.waitForTimeout(250)
  }
  test.info().annotations.push({ type: 'Start click', description: `${slowest(start)} ms` })
  expectQuickKeys((await takeInteractions(page)).filter(([name]) => name.startsWith('key')))
})

test('Letter Rain falls at 60 fps and answers keys within 50 ms', async ({ page }) => {
  await recordInteractions(page)
  await startGame(page, 'letter-rain')
  const frames = await page.evaluate(() => new Promise<number[]>((resolve) => {
    const times: number[] = []
    let last = performance.now()
    const frame = (now: number) => {
      times.push(now - last)
      last = now
      if (times.length < 180) requestAnimationFrame(frame)
      else resolve(times)
    }
    requestAnimationFrame(frame)
  }))
  const sorted = [...frames].sort((a, b) => a - b)
  const p95 = sorted[Math.floor(sorted.length * 0.95)]!
  expect(p95, '95th-percentile frame time, ms (60 fps = 16.7)').toBeLessThanOrEqual(20)

  for (const key of ['KeyD', 'KeyF', 'KeyJ', 'KeyK', 'KeyA', 'KeyS']) {
    await page.keyboard.press(key)
    await page.waitForTimeout(200)
  }
  expectQuickKeys((await takeInteractions(page)).filter(([name]) => name.startsWith('key')))
})

test('answering a quiz shows its feedback within 200 ms', async ({ page }) => {
  await recordInteractions(page)
  await startGame(page, 'sound-quiz')
  for (let i = 0; i < 4; i++) {
    await page.keyboard.press('1')
    await page.waitForTimeout(400)
    const next = page.getByRole('button', { name: /^Next/ })
    if (await next.count()) await next.first().click()
    await page.waitForTimeout(400)
  }
  const answers = await takeInteractions(page)
  expect(answers.length, 'answers recorded').toBeGreaterThan(0)
  expect(slowest(answers), 'slowest interaction, ms').toBeLessThanOrEqual(200)
})
