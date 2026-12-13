import { expect, test, type Page } from '@playwright/test'

// Stage 6.2: the learning path's unit list at a 320px phone. Each unit's topic lists its letters and vowels in
// the order they're taught and fits in its two lines, so the bold, underlined next item is never cut off.

test.beforeEach(() => test.skip(test.info().project.name !== 'chromium', 'layout at one width, one engine'))
test.use({ viewport: { width: 320, height: 640 } })

/** One lesson done, so the learner is a returning one and the next item is Set 1's long vowel. */
async function oneLessonDone(page: Page) {
  await page.addInitScript(() => {
    if (localStorage.getItem('tag:v1:progress')) return
    const at = Date.UTC(2026, 11, 1)
    localStorage.setItem('tag:v1:progress', JSON.stringify({ schemaVersion: 1, data: {
      bests: {}, attempts: [], lessons: { 'set-1/ko_kai': { accuracy: 1, newItemAccuracy: 1, firstAt: at, at } },
      results: [], mastery: {}, placement: null, typing: 'yes', openLesson: null, openPractice: null, carryOver: {}, updatedAt: at,
    } }))
  })
}

/**
 * Scripts arrive 400 ms late, as on a phone's connection: the prerendered page paints first and the app takes
 * over after, which is when progress loads and a page can move. (Locally the app starts before the first paint.)
 */
async function slowScripts(page: Page) {
  await page.route('**/_nuxt/*.js', async (route) => {
    await new Promise(resolve => setTimeout(resolve, 400))
    await route.continue()
  })
}

/** Fonts arrive 200 ms late: soon enough when requested with the HTML, too late when found only after drawing. */
async function slowFonts(page: Page) {
  await page.route('**/_nuxt/*.woff2', async (route) => {
    await new Promise(resolve => setTimeout(resolve, 200))
    await route.continue()
  })
}

/** The page's layout shift so far (CLS's sum, as one window: the page is short-lived here). */
async function layoutShift(page: Page) {
  await page.waitForLoadState('networkidle')
  await page.waitForTimeout(500)
  return page.evaluate(() => new Promise<number>((resolve) => {
    let total = 0
    new PerformanceObserver((list) => {
      for (const e of list.getEntries() as (PerformanceEntry & { value: number, hadRecentInput: boolean })[]) if (!e.hadRecentInput) total += e.value
    }).observe({ type: 'layout-shift', buffered: true })
    setTimeout(() => resolve(total), 100)
  }))
}

// The new learner's choices are in the prerendered page, and a returning learner's are hidden before the first
// paint, so the list below doesn't move as progress loads (it moved by 0.16 before Stage 6.2; the budget is 0.05).
test.describe('at Lighthouse\'s phone size', () => {
  // How much a shift counts depends on how much of the screen moves; Lighthouse measures at 412 × 823.
  test.use({ viewport: { width: 412, height: 823 } })

test('the learning path doesn\'t move as it loads, for a first visit or a returning learner', async ({ page }) => {
  await slowScripts(page)
  await page.goto('/lessons')
  expect(await layoutShift(page), 'first visit').toBeLessThan(0.05)
  await expect(page.getByRole('heading', { name: 'Where would you like to start?' })).toBeVisible()

  const returning = await page.context().newPage()
  await oneLessonDone(returning)
  await slowScripts(returning)
  await returning.goto('/lessons')
  expect(await layoutShift(returning), 'returning learner').toBeLessThan(0.05)
  await expect(returning.getByRole('heading', { name: 'Where would you like to start?' })).toBeHidden()
  // …and everything else is there. In Stage 6.2 the rule that hides the new learner's choices hid the whole
  // page instead, and the test above still passed (6.2.3).
  await expect(returning.getByRole('heading', { name: 'Next up' })).toBeVisible()
  await expect(returning.getByRole('heading', { name: 'The path' })).toBeVisible()
  // Other pages show their content to a returning learner too.
  for (const [link, heading] of [['Settings', 'Settings'], ['Games', 'Games']] as const) {
    await returning.goto(`/${link.toLowerCase()}`)
    await expect(returning.getByRole('heading', { level: 1 })).toContainText(heading)
    await expect(returning.getByRole('heading', { level: 1 })).toBeVisible()
  }
})
})

// Settings is drawn in the browser, so its HTML is a shell: the build copies the font preloads into it
// (modules/static-host/fonts.ts). Without them its text moved by 0.09 as the fonts swapped in (GitHub's Lighthouse
// run, Stage 6.2.2).
test.describe('a page drawn in the browser, at Lighthouse\'s phone size', () => {
  test.use({ viewport: { width: 412, height: 823 } })

  test('Settings doesn\'t move as its fonts arrive', async ({ page }) => {
    // How far text moves when its font swaps in depends on the font drawn meanwhile, which depends on the machine
    // (GitHub's runner moved 0.09, this workspace 0.0002). The second font in the page's list stands in for a
    // wide system font, as on a device whose fallback differs a lot from Sarabun.
    await page.addInitScript(() => {
      const style = document.createElement('style')
      style.textContent = '@font-face { font-family: "Noto Sans Thai Looped"; src: local("DejaVu Sans Mono"), local("Liberation Mono"); }'
      // Init scripts run before the page has a <head>.
      document.addEventListener('DOMContentLoaded', () => document.head.appendChild(style))
    })
    await slowScripts(page)
    await slowFonts(page)
    await page.goto('/settings')
    expect(await layoutShift(page)).toBeLessThan(0.05)
  })
})

test('every unit topic fits in two lines, in lesson order, with the next item shown', async ({ page }) => {
  // The next item is Set 1's long vowel, อา, taught second.
  await oneLessonDone(page)
  await page.goto('/lessons')
  await expect(page.locator('.units__next')).toHaveText('อา')

  const topics = page.locator('.units__topic')
  // After the introduction and Keyboard basics.
  await expect(topics.nth(2)).toHaveText(/^ก อา ข ค ง จ อะ$/)
  const clipped = await topics.evaluateAll(els => els
    .filter(el => el.scrollHeight > el.clientHeight + 1)
    .map(el => el.textContent))
  expect(clipped, 'topics cut off at 320px').toEqual([])
  // The next item lies inside its topic's visible box.
  const inside = await page.locator('.units__next').evaluate((el) => {
    const box = el.closest('.units__topic')!.getBoundingClientRect()
    const r = el.getBoundingClientRect()
    return r.top >= box.top && r.bottom <= box.bottom + 1 && r.right <= box.right + 1
  })
  expect(inside).toBe(true)
})
