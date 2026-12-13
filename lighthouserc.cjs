// Lighthouse CI (Stage 6.2): the speed and SEO requirements of the Non-functional spec, on Lighthouse's default
// mobile profile (a mid-range phone on a throttled 4G connection). `pnpm lighthouse` builds the site as it will be
// on its real domain (indexable, so SEO is checked as search engines will see it), serves it with wrangler as
// Cloudflare does, and runs each page three times, judging the median.
//
// INP needs a real visitor's taps, so a lab run can't measure it: tests/e2e/responsiveness.spec.ts measures the
// interactions themselves. Total Blocking Time (time the main thread is too busy to respond while the page loads)
// is shown as a warning at 200 ms: in December 2026 the heavier pages (a letter, a lesson, Settings) spent
// 450–700 ms starting the app on a slowed CPU, mostly Vue taking over the page and the first layout of Thai text.

/** One page of each kind; a new kind of page belongs here. */
const PAGES = [
  '/', '/about', '/settings', '/explore/letters', '/explore/letters/ko-kai', '/explore/vowels/sara-a',
  '/lessons', '/lessons/set-1', '/lessons/set-1/ko_kai', '/lessons/intro/how-thai-works', '/games', '/games/sound-quiz', '/games/typing-dojo',
]

/** Pages kept out of search on purpose (noindex: Settings, a lesson's own page), so SEO isn't scored on them. */
const NOINDEX = /\/(settings|lessons\/check|lessons\/review|lessons\/[^/]+\/[^/]+)$/

const SPEED = {
  'largest-contentful-paint': ['error', { maxNumericValue: 2000 }],
  'cumulative-layout-shift': ['error', { maxNumericValue: 0.05 }],
  'total-blocking-time': ['warn', { maxNumericValue: 200 }],
}

module.exports = {
  ci: {
    collect: {
      startServerCommand: 'pnpm preview',
      startServerReadyPattern: 'Ready on',
      startServerReadyTimeout: 60_000,
      url: PAGES.map(p => `http://localhost:8787${p}`),
      numberOfRuns: 3,
      settings: {
        // The headless Chrome in CI can't use a sandbox as root.
        chromeFlags: '--no-sandbox --headless=new',
      },
    },
    assert: {
      assertMatrix: [
        { matchingUrlPattern: NOINDEX.source, aggregationMethod: 'median', assertions: SPEED },
        { matchingUrlPattern: `^(?!.*${NOINDEX.source})`, aggregationMethod: 'median', assertions: { ...SPEED, 'categories:seo': ['error', { minScore: 1 }] } },
      ],
    },
    upload: {
      // Reports stay with the run (GitHub keeps them as an artifact); nothing is published.
      target: 'filesystem',
      outputDir: '.lighthouseci/reports',
    },
  },
}
