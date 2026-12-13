import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { gzipSync } from 'node:zlib'
import { expect, test, type Page } from '@playwright/test'

// Stage 6.2: the size budgets (Non-functional spec → Performance). Each page is loaded as a visitor would (a
// game also started), every script, stylesheet and font it fetches is recorded, and their gzipped sizes are
// added up from the build (Cloudflare serves them compressed; fonts are compressed already). Inline <style>
// counts as CSS. The budgets sit a little above what the pages needed in December 2026 (JavaScript 132–171 KB,
// most of it Nuxt, Vue, the router and i18n; fonts 84–132 KB), so they catch growth rather than set a target.
const BUDGET = { js: 180 * 1024, css: 25 * 1024, fonts: 140 * 1024 }

const PUBLIC = join(import.meta.dirname, '../../.output/public')
const gzipped = new Map<string, number>()
function sizeOf(path: string): number {
  if (!gzipped.has(path)) {
    const bytes = readFileSync(join(PUBLIC, path))
    // Fonts are already compressed; Cloudflare doesn't gzip them.
    gzipped.set(path, /\.woff2?$/.test(path) ? bytes.length : gzipSync(bytes).length)
  }
  return gzipped.get(path)!
}

test.beforeEach(() => test.skip(test.info().project.name !== 'chromium', 'what a page downloads is the same in every engine'))

async function measure(page: Page, path: string, then?: (page: Page) => Promise<void>) {
  const files = new Set<string>()
  page.on('response', (r) => {
    const { pathname } = new URL(r.url())
    if (/\.(m?js|css|woff2?)$/.test(pathname)) files.add(pathname)
  })
  await page.goto(path)
  await page.waitForLoadState('networkidle')
  if (then) {
    await then(page)
    await page.waitForLoadState('networkidle')
  }
  const inlineCss = await page.evaluate(() => [...document.querySelectorAll('style')].map(s => s.textContent ?? '').join(''))
  const total = { js: 0, css: 0, fonts: 0 }
  for (const f of files) {
    if (/\.m?js$/.test(f)) total.js += sizeOf(f)
    else if (f.endsWith('.css')) total.css += sizeOf(f)
    else total.fonts += sizeOf(f)
  }
  if (inlineCss) total.css += gzipSync(inlineCss).length
  return total
}

const kb = (n: number) => `${(n / 1024).toFixed(1)} KB`

const PAGES: [string, ((page: Page) => Promise<void>)?][] = [
  ['/'], ['/about'], ['/settings'], ['/explore/letters'], ['/explore/letters/ko-kai'], ['/explore/vowels/sara-a'],
  ['/lessons'], ['/lessons/set-1/ko_kai'], ['/lessons/intro/how-thai-works'], ['/lessons/concept-1/tone_rules'], ['/lessons/check'], ['/lessons/keyboard'],
  ['/games'],
  ...['sound-quiz', 'listening-quiz', 'class-sort', 'vowel-match', 'memory', 'tone-calculator', 'typing-dojo', 'letter-rain']
    .map(g => [`/games/${g}`, async (page: Page) => page.getByRole('button', { name: 'Start', exact: true }).click()] as [string, (page: Page) => Promise<void>]),
]

test('every page stays within its download budget', async ({ page }) => {
  test.setTimeout(120_000)
  const report: string[] = []
  const over: string[] = []
  for (const [path, then] of PAGES) {
    // A new page each time, so nothing is reused from the page before.
    const fresh = await page.context().newPage()
    const t = await measure(fresh, path, then)
    await fresh.close()
    report.push(`${path.padEnd(28)} JS ${kb(t.js).padStart(9)}   CSS ${kb(t.css).padStart(8)}   fonts ${kb(t.fonts).padStart(8)}`)
    for (const k of ['js', 'css', 'fonts'] as const) if (t[k] > BUDGET[k]) over.push(`${path}: ${k} ${kb(t[k])} > ${kb(BUDGET[k])}`)
  }
  await test.info().attach('sizes.txt', { body: report.join('\n'), contentType: 'text/plain' })
  console.log(report.join('\n'))
  expect(over).toEqual([])
})
