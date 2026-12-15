import { expect, test } from '@playwright/test'

// Stage 5.3: progress saved to a file in one browser loads in another, and is combined with what's there.

const T0 = Date.UTC(2026, 11, 1)
const lesson = (at: number) => ({ accuracy: 0.9, newItemAccuracy: 1, firstAt: at, at })

function seed(lessons: Record<string, unknown>) {
  const progress = {
    bests: {}, attempts: [], lessons, results: [], mastery: {}, placement: null, typing: 'yes',
    openLesson: null, openPractice: null, carryOver: {}, updatedAt: T0,
  }
  // The backup file (Chrome and Edge on computers) opens a system dialog a test can't answer, so this test
  // saves by download, as other browsers do.
  return { progress, file: { backupEnabled: false } }
}

test('a progress file saved in one browser loads in another', async ({ browser }) => {
  // Two browsers, a download and an upload in one test: more than the default 30 s when several test browsers
  // share the machine (Stage 6.5.1: Firefox's download and WebKit's save both ran out of time).
  test.slow()
  // The first device: two lessons done.
  const first = await browser.newContext({ acceptDownloads: true })
  const { progress, file } = seed({ 'set-1/ko_kai': lesson(T0), 'set-1/kho_khai': lesson(T0 + 1) })
  await first.addInitScript(([p, f]) => {
    if (localStorage.getItem('tag:v1:progress')) return
    localStorage.setItem('tag:v1:progress', JSON.stringify({ schemaVersion: 1, data: p }))
    localStorage.setItem('tag:v1:file', JSON.stringify({ schemaVersion: 1, data: f }))
  }, [progress, file] as const)
  const page = await first.newPage()
  await page.goto('/settings')
  await page.waitForLoadState('networkidle')
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Save progress file' }).click(),
  ])
  expect(download.suggestedFilename()).toMatch(/^thai-alphabet-progress-\d{4}-\d{2}-\d{2}\.json$/)
  // Kept outside the browser: its downloads go when it closes.
  const path = test.info().outputPath('progress.json')
  await download.saveAs(path)
  await expect(page.getByText('Last saved just now.')).toBeVisible()
  await first.close()

  // A new device with nothing on it.
  const second = await browser.newContext()
  const fresh = await second.newPage()
  await fresh.goto('/settings')
  await fresh.waitForLoadState('networkidle')
  await fresh.locator('input[type="file"]').setInputFiles(path)
  await expect(fresh.getByText('In the file: lessons done 2 · sets practised 0')).toBeVisible()
  await expect(fresh.getByText('In this browser: lessons done 0 · sets practised 0')).toBeVisible()
  await fresh.getByRole('button', { name: 'Load and combine' }).click()
  await expect(fresh.getByText('Progress loaded. Lessons done now: 2.')).toBeVisible()

  // It's in the browser's own storage, so it's still there after a reload.
  await fresh.reload()
  await fresh.waitForLoadState('networkidle')
  const stored = await fresh.evaluate(() => JSON.parse(localStorage.getItem('tag:v1:progress') ?? '{}'))
  expect(Object.keys(stored.data.lessons).sort()).toEqual(['set-1/kho_khai', 'set-1/ko_kai'])
  await second.close()
})
