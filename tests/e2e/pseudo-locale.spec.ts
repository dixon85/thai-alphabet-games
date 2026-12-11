import { expect, test, type Page } from '@playwright/test'
import { chants } from '../../content/chants'
import { letters } from '../../content/letters'
import { owner } from '../../content/owner'
import { slideExamples } from '../../content/slides'
import { syllables } from '../../content/syllables'
import { vowels } from '../../content/vowels'
import { words } from '../../content/words'

// Stage 6.1: the app is ready for other languages. Every message is served as a pseudo-translation, with
// accented letters and about 40% longer (translations into German or French often run that much longer). Then:
// - English left on screen is text that doesn't come from the messages, so it would stay English in any language;
// - at 320px wide, nothing is cut off or pushes the page sideways when the words are longer.
// Test-only: the app ships English; the messages request is answered here.

const ACCENTED: Record<string, string> = Object.fromEntries(
  [...'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ'].map((c, i) =>
    [c, [...'àƀċđéƒĝĥîĵķļɱñöƥʠŕšţûṽŵẋýžÀƁĊĐÉƑĜĤÎĴĶĻṀÑÖƤɊŔŠŢÛṼŴẊÝŽ'][i]!]),
)

/** Accents the words of one message and pads it, leaving its placeholders ({name}), links (@:key) and plural bars. */
export function pseudo(message: string): string {
  return message.split('|').map((form) => {
    let letters = 0
    const text = form.replace(/(\{[^}]*\}|@[.:a-z]*\{[^}]*\}|@:[\w.]+)|([A-Za-z])/g, (all, keep: string | undefined, letter: string | undefined) => {
      if (keep) return keep
      letters++
      return ACCENTED[letter!]!
    })
    if (!letters) return form
    // The padding is words of up to 5 characters, so it wraps like real words rather than one very long word.
    const padding = '~'.repeat(Math.ceil(letters * 0.4)).match(/~{1,5}/g)!.join(' ')
    return `⟦${text} ${padding}⟧`
  }).join('|')
}

function pseudoAll(messages: unknown): unknown {
  if (typeof messages === 'string') return pseudo(messages)
  if (Array.isArray(messages)) return messages.map(pseudoAll)
  if (messages && typeof messages === 'object') return Object.fromEntries(Object.entries(messages).map(([k, v]) => [k, pseudoAll(v)]))
  return messages
}

/** Every romanisation in the content (Thai written in Latin letters, the same in every language). */
function romanisations(data: unknown, key = ''): string[] {
  if (typeof data === 'string') return /roman/i.test(key) ? [data] : []
  if (Array.isArray(data)) return data.flatMap(d => romanisations(d, key))
  if (data && typeof data === 'object') return Object.entries(data).flatMap(([k, v]) => romanisations(v, k))
  return []
}

// Latin text that isn't English: romanised Thai, and the owner's name and contact details.
const NOT_ENGLISH = [...new Set([
  ...romanisations([letters, vowels, words, chants, slideExamples, syllables]),
  ...Object.values(owner).filter((v): v is string => typeof v === 'string'),
])].sort((a, b) => b.length - a.length)

test.beforeEach(() => test.skip(test.info().project.name !== 'chromium', 'checks the page, not the engine'))
test.use({ viewport: { width: 320, height: 640 } })

async function openPseudo(page: Page) {
  await page.route('**/_i18n/**/messages.json', async (route) => {
    const response = await route.fetch()
    await route.fulfill({ response, json: pseudoAll(await response.json()) })
  })
  await page.goto('/')
  await page.waitForLoadState('networkidle')
  await page.waitForFunction(() => {
    const app = (document.querySelector('#__nuxt') as { __vue_app__?: { config: { globalProperties: { $nuxt?: { isHydrating?: boolean } } } } } | null)?.__vue_app__
    return app?.config.globalProperties.$nuxt?.isHydrating === false
  })
}

/** Moves to a page in the app (the prerendered HTML is English; a page drawn in the browser uses the messages). */
async function go(page: Page, path: string) {
  await page.evaluate(async (to) => {
    const app = (document.querySelector('#__nuxt') as unknown as { __vue_app__: { config: { globalProperties: { $router: { push: (to: string) => Promise<unknown> } } } } }).__vue_app__
    await app.config.globalProperties.$router.push(to)
  }, path)
  await page.waitForLoadState('networkidle')
  await page.waitForTimeout(200)
}

/** Visible text with Latin letters that isn't from the messages. */
async function englishLeft(page: Page) {
  return page.evaluate((notEnglish) => {
    const found: string[] = []
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const el = node.parentElement!
      if (!el.checkVisibility() || el.closest('script, style, [aria-hidden="true"], .visually-hidden')) continue
      // Inside a message's brackets is fine; Latin words outside them are English that wasn't translated.
      let text = node.textContent ?? ''
      // Brackets nest when a message links another, so the innermost go first.
      while (/⟦[^⟦⟧]*⟧/.test(text)) text = text.replace(/⟦[^⟦⟧]*⟧/g, '')
      for (const latin of notEnglish) text = text.split(latin).join('')
      const words = text.match(/[A-Za-z]{2,}/g)
      if (words) found.push(`${el.tagName.toLowerCase()}.${[...el.classList].join('.')}: ${node.textContent!.trim().slice(0, 60)}`)
    }
    return [...new Set(found)]
  }, NOT_ENGLISH)
}

/** Elements that cut text off, and whether the page scrolls sideways. */
async function overflow(page: Page) {
  return page.evaluate(() => {
    const cut: string[] = []
    for (const el of document.querySelectorAll<HTMLElement>('body *')) {
      // Text hidden for screen readers is clipped on purpose (a 1px box).
      if (!el.checkVisibility() || !el.textContent?.trim() || el.getBoundingClientRect().width <= 1) continue
      const style = getComputedStyle(el)
      const clips = style.overflowX !== 'visible' || style.textOverflow === 'ellipsis'
      // A unit's topic on the learning path is one line by design; the unit's own page lists it all.
      if (el.classList.contains('units__topic')) continue
      if (clips && el.scrollWidth > el.clientWidth + 1 && style.overflowX !== 'auto' && style.overflowX !== 'scroll')
        cut.push(`${el.tagName.toLowerCase()}.${[...el.classList].join('.')}: ${el.textContent.trim().slice(0, 50)}`)
    }
    const sideways = document.documentElement.scrollWidth > document.documentElement.clientWidth + 1
    return { cut, sideways }
  })
}

const ROUTES = [
  '/', '/about', '/accessibility', '/privacy', '/terms', '/help/thai-voice', '/settings',
  '/explore/letters', '/explore/letters/ko-kai', '/explore/vowels', '/explore/vowels/sara-a',
  '/games', '/games/sound-quiz', '/games/typing-dojo', '/games/letter-rain', '/games/class-sort',
  '/lessons', '/lessons/check', '/lessons/set-1', '/lessons/set-1/ko_kai', '/lessons/keyboard',
]

test('every page is translated and fits at 320px with longer words', async ({ page }) => {
  test.setTimeout(120_000)
  await openPseudo(page)
  const problems: Record<string, unknown> = {}
  for (const path of ROUTES) {
    await go(page, path)
    const english = await englishLeft(page)
    const { cut, sideways } = await overflow(page)
    if (english.length || cut.length || sideways) problems[path] = { english, cut, sideways }
  }
  expect(problems).toEqual({})
})
