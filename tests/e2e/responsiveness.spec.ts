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

/**
 * Starts recording interactions before the page's own scripts run. The browser reports only interactions taking
 * 16 ms or more (its smallest threshold), so a fast one leaves no entry: the page also counts the key presses and
 * clicks it receives, to tell "fast" from "never happened" (Stage 6.2.1: on a fast PC most presses were unreported).
 */
async function recordInteractions(page: Page) {
  await page.addInitScript(() => {
    const w = window as unknown as { interactions: [string, number][], received: number }
    w.interactions = []
    w.received = 0
    for (const type of ['keydown', 'click']) addEventListener(type, () => w.received++, { capture: true })
    new PerformanceObserver((list) => {
      for (const e of list.getEntries() as (PerformanceEntry & { interactionId?: number })[]) {
        if (e.interactionId) w.interactions.push([e.name, e.duration])
      }
    }).observe({ type: 'event', durationThreshold: 16, buffered: true } as PerformanceObserverInit)
  })
}

/**
 * The interactions since the last call: those reported, as [event, milliseconds] (rounded to 8 ms by the browser),
 * and how many key presses and clicks the page received.
 */
const takeInteractions = (page: Page) => page.evaluate(() => {
  const w = window as unknown as { interactions: [string, number][], received: number }
  const received = w.received
  w.received = 0
  return { reported: w.interactions.splice(0), received }
})

type Taken = Awaited<ReturnType<typeof takeInteractions>>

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
 * Every key press reached the page and showed within 50 ms, allowing one up to 100 ms: a test machine running
 * other work (CI) can delay a single frame, which isn't the app's doing. Two slow keys, or one very slow, is.
 * Presses the browser didn't report took under 16 ms.
 */
function expectQuickKeys({ reported, received }: Taken, pressed: number) {
  expect(received, 'key presses the page received').toBe(pressed)
  const times = reported.filter(([name]) => name.startsWith('key')).map(([, d]) => d).sort((a, b) => b - a)
  expect(times[0] ?? 0, 'slowest key press, ms').toBeLessThanOrEqual(100)
  expect(times[1] ?? 0, 'second-slowest key press, ms').toBeLessThanOrEqual(50)
}

test('a key press in Typing Dojo shows within 50 ms', async ({ page }) => {
  await recordInteractions(page)
  const start = await startGame(page, 'typing-dojo')
  // Right and wrong keys alike: each changes what's on screen.
  const keys = ['KeyD', 'KeyA', 'KeyK', 'Space', 'KeyD', 'KeyF', 'KeyJ', 'KeyS']
  for (const key of keys) {
    await page.keyboard.press(key)
    await page.waitForTimeout(250)
  }
  test.info().annotations.push({ type: 'Start click', description: `${slowest(start.reported)} ms` })
  expectQuickKeys(await takeInteractions(page), keys.length)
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

  const keys = ['KeyD', 'KeyF', 'KeyJ', 'KeyK', 'KeyA', 'KeyS']
  for (const key of keys) {
    await page.keyboard.press(key)
    await page.waitForTimeout(200)
  }
  expectQuickKeys(await takeInteractions(page), keys.length)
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
  const { reported, received } = await takeInteractions(page)
  expect(received, 'answers and Next clicks the page received').toBeGreaterThanOrEqual(4)
  // Unreported interactions took under 16 ms.
  expect(slowest(reported), 'slowest interaction, ms').toBeLessThanOrEqual(200)
})
