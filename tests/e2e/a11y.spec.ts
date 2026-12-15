import AxeBuilder from '@axe-core/playwright'
import { completeIntroScreen, completeSlide, SLIDES_WALK_MS, hydrated, INTRO_WALK_MS } from './support'
import { expect, test, type Page } from '@playwright/test'
import { keyForChar } from '../../app/utils/kedmanee'

// Stage 6.1: axe finds no WCAG 2.2 A or AA problems on any kind of page, in light and dark, nor in the states
// a page only reaches by playing (a game mid-round, a pause menu, each step of a lesson, a dialog).
// axe catches about a third of real problems; the rest are in the manual checklist (A11Y-CHECKLIST.md).
// Chromium and the iPhone SE only: axe checks the page, not the engine, and the iPhone is the narrowest screen.

const TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']

test.beforeEach(() => test.skip(!['chromium', 'iphone-se'].includes(test.info().project.name), 'axe checks the page; one engine is enough'))

/** Fails with each problem, its impact and the first few elements, so the report says what to fix. */
async function expectNoViolations(page: Page, where: string) {
  const { violations } = await new AxeBuilder({ page }).withTags(TAGS).analyze()
  const found = violations.map(v =>
    `${v.id} (${v.impact}) ×${v.nodes.length}: ${v.help}\n    ${v.nodes.slice(0, 3).map(n => n.target.join(' ')).join('\n    ')}`)
  expect(found, `axe on ${where}`).toEqual([])
}

/** Opens a page and waits until Vue has hydrated it: a click on prerendered HTML before then does nothing. */
async function open(page: Page, path: string) {
  await page.goto(path)
  await page.waitForLoadState('networkidle')
  await hydrated(page)
}

// One page of each kind. A new kind of page belongs here.
const ROUTES = [
  '/', '/about', '/accessibility', '/privacy', '/terms', '/help/thai-voice', '/settings',
  '/explore/letters', '/explore/letters/ko-kai', '/explore/vowels', '/explore/vowels/sara-a',
  '/games', '/lessons', '/lessons/check', '/lessons/set-1', '/lessons/set-1/ko_kai', '/lessons/set-1/practice',
  '/lessons/concept-1', '/lessons/keyboard', '/lessons/intro', '/lessons/review',
  '/review/clips', '/review/voices', '/review/latency', '/no-such-page',
]
const GAMES = ['sound-quiz', 'listening-quiz', 'class-sort', 'vowel-match', 'memory', 'tone-calculator', 'typing-dojo', 'letter-rain']

for (const scheme of ['light', 'dark'] as const) {
  test.describe(`${scheme} theme`, () => {
    test.beforeEach(() => test.skip(test.info().project.name !== 'chromium', 'every page on the desktop; the iPhone has its own test'))
    test.use({ colorScheme: scheme })

    for (const path of ROUTES) {
      test(`${path} has no axe violations`, async ({ page }) => {
        await open(page, path)
        await expectNoViolations(page, path)
      })
    }

    // Stage 6.4: the introduction's six screens, each after its interaction, and a concept slide's questions.
    test('the introduction, screen by screen, has no axe violations', async ({ page }) => {
      test.setTimeout(INTRO_WALK_MS)
      await open(page, '/lessons/intro/how-thai-works')
      for (let n = 1; n <= 6; n++) {
        await completeIntroScreen(page, n)
        await expectNoViolations(page, `introduction screen ${n}`)
        if (n < 6) await page.getByRole('button', { name: /^Next/ }).click()
      }
    })

    test('a concept slide\'s rule card and questions have no axe violations', async ({ page }) => {
      test.setTimeout(SLIDES_WALK_MS)
      await open(page, '/lessons/concept-1/tone_rules')
      // Each slide's examples heard first (Next waits for them).
      for (let i = 0; i < 3; i++) {
        await completeSlide(page)
        await page.getByRole('button', { name: /^Next/ }).click()
      }
      await expectNoViolations(page, 'the rule card')
      await page.getByRole('button', { name: /^Next/ }).click()
      await page.locator('.slides__option').first().click()
      await expectNoViolations(page, 'a question answered')
    })

    test('the Report a problem button and its form have no axe violations', async ({ page }) => {
      await open(page, '/about')
      await page.getByRole('button', { name: 'Report a problem' }).click()
      await expect(page.getByRole('dialog', { name: 'Report a problem or an idea' })).toBeVisible()
      await page.getByText('What\'s sent with your report').click()
      await expectNoViolations(page, 'the report form')
    })

    for (const game of GAMES) {
      test(`${game} while playing has no axe violations`, async ({ page }) => {
        await open(page, `/games/${game}`)
        await page.getByRole('button', { name: 'Start', exact: true }).click()
        await expect(page.getByRole('button', { name: 'Start', exact: true })).toBeHidden()
        await expectNoViolations(page, `${game} playing`)

        // Answer once (a key for the typing games, else the first choice), to check the feedback state.
        if (game === 'typing-dojo' || game === 'letter-rain') await page.keyboard.press('d')
        else {
          // A choice in the round, not the bar's icon buttons (pause, quit) or a speaker.
          const choice = page.locator('main button:not([disabled]):not(.icon-btn)').filter({ hasNotText: /Hear|🔊/ }).first()
          await choice.click()
        }
        await expectNoViolations(page, `${game} answered`)

        if (game === 'typing-dojo') {
          await page.keyboard.press('Escape')
          await expect(page.getByText('Paused', { exact: true })).toBeVisible()
          await expectNoViolations(page, 'the pause menu')
        }
      })
    }

    test('Typing Dojo options, an error and the quit confirmation have no axe violations', async ({ page }) => {
      await open(page, '/games/typing-dojo')
      await page.getByRole('button', { name: 'Change' }).click()
      await page.getByRole('button', { name: 'Practise this' }).click()
      await expect(page.getByRole('alert')).toBeVisible()
      await expectNoViolations(page, 'the options with the no-Thai-text error')

      // Over 40 characters of your own text, so leaving asks first.
      await page.getByLabel('Practise your own Thai text').fill('กา ขา คา งา จา ฉา ชา ซา ญา ดา ตา ถา ทา นา บา ปา')
      await page.getByRole('button', { name: 'Practise this' }).click()
      await page.getByRole('button', { name: 'Quit' }).click()
      await expect(page.getByRole('group', { name: /Leave this round/ })).toBeVisible()
      await expectNoViolations(page, 'the quit confirmation')
    })

    test('the shortcuts list and each card tip have no axe violations', async ({ page }) => {
      await open(page, '/lessons/set-1/sara_aa')
      const tips = page.getByRole('dialog').filter({ hasText: /Tip \d of/ })
      await expect(tips).toBeVisible()
      for (let n = 1; await tips.count() && n <= 5; n++) {
        await expectNoViolations(page, `vowel card tip ${n}`)
        await tips.getByRole('button', { name: /^(Next tip|Got it)/ }).click()
      }
      await page.keyboard.press('Shift+Slash')
      await expect(page.getByRole('dialog', { name: 'Keyboard shortcuts' })).toBeVisible()
      await expectNoViolations(page, 'the shortcuts list')
    })

    test('every step of a lesson has no axe violations', async ({ page }) => {
      test.setTimeout(120_000)
      await open(page, '/lessons/set-1/ko_kai')
      const main = page.locator('main')
      const seen = new Set<string>()
      // Checks each new screen (a question, its feedback, each typing stage...) until the lesson is complete.
      for (let move = 0; move < 120; move++) {
        const screen = (await main.innerText()).replace(/\s+/g, ' ')
        if (!seen.has(screen)) {
          seen.add(screen)
          await expectNoViolations(page, `the lesson: ${screen.slice(0, 80)}`)
        }
        if (screen.includes('Lesson complete')) break
        // Move on: a button that continues, else the first choice (every choice has a number key), else a key
        // for the typing steps (or anything else, to see whether it moves).
        const next = main.getByRole('button', { name: /^(Continue|Practise it|Start typing|Skip warm-up|Next|Next lesson)$/ }).first()
        // An enabled one: a disabled Hear (a chant with no Thai voice) can never be clicked, and the walk would
        // wait on it until the test timed out (Stage 6.5.1).
        const hear = main.getByRole('button', { name: /^Hear/, disabled: false }).first()
        // The card tips: through to Got it (Continue waits for it: Stage 6.4.4).
        const tip = page.getByRole('dialog').getByRole('button', { name: /^(Next tip|Got it)/ })
        if (await tip.count()) await tip.click()
        else if (await next.count() && await next.isEnabled()) await next.click()
        // With a recording or a Thai voice, Continue waits until the card has been heard; without a click first,
        // the browser blocks the sound playing by itself.
        else if (await next.count() && await hear.count()) await hear.click()
        // Continue is there but waiting (a sound finishing): wait, rather than press a key into the screen.
        else if (await next.count()) { /* the next pass looks again */ }
        else if (await main.locator('.target__part--current').count()) {
          // Typing: the key for the next character of the text, on the Kedmanee layout.
          const char = await main.locator('.target').evaluate((target) => {
            const current = target.querySelector('.target__part--current')!
            const typed = current.querySelector('.target__typed')?.textContent ?? ''
            const pending = current.querySelector('.target__pending')?.textContent ?? ''
            return (current.textContent ?? '').slice(pending.length + typed.length).replace('\u00a0', ' ')[0]!
          })
          const key = keyForChar(char)!
          await page.keyboard.press(key.shift ? `Shift+${key.code}` : key.code)
        }
        else await page.keyboard.press('1')
        await page.waitForTimeout(150)
      }
      await expect(main.getByText('Lesson complete')).toBeVisible()
    })
  })
}

test.describe('on an iPhone', () => {
  test.beforeEach(() => test.skip(test.info().project.name !== 'iphone-se', 'the iPhone install how-to'))

  test('home and the install how-to have no axe violations', async ({ page }) => {
    // One lesson done, so the install banner shows.
    await page.addInitScript(() => {
      if (localStorage.getItem('tag:v1:progress')) return
      const at = Date.UTC(2026, 11, 1)
      localStorage.setItem('tag:v1:progress', JSON.stringify({ schemaVersion: 1, data: {
        bests: {}, attempts: [], lessons: { 'set-1/ko_kai': { accuracy: 1, newItemAccuracy: 1, firstAt: at, at } },
        results: [], mastery: {}, placement: null, typing: 'yes', openLesson: null, openPractice: null, carryOver: {}, updatedAt: at,
      } }))
    })
    await open(page, '/')
    await expectNoViolations(page, 'home on an iPhone')
    await page.getByRole('button', { name: 'Add to Home Screen' }).first().click()
    await expect(page.getByRole('dialog')).toBeVisible()
    await expectNoViolations(page, 'the iPhone install how-to')
  })
})
