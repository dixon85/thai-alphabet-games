import { existsSync } from 'node:fs'
import { defineConfig, devices } from '@playwright/test'

// End-to-end tests run against the generated site served the way Cloudflare serves it: `wrangler dev` uses
// Cloudflare's own runtime with wrangler.jsonc, so routing, the 404 page and _headers behave as in production.
// Build first: `pnpm generate`, then `pnpm e2e`.
const port = 8787

// Without a build, wrangler stops with an error about assets.directory: say what to do instead (Stage 6.4).
if (!existsSync('.output/public/index.html')) {
  console.error('No build to test: run `pnpm generate` first, then `pnpm e2e`.')
  process.exit(1)
}
/** Tests that measure how long things take (responsiveness.spec.ts): run in the 'timing' project, alone. */
const TIMED = /responsiveness\.spec\.ts$/

export default defineConfig({
  testDir: 'tests/e2e',
  fullyParallel: true,
  // At most 4 browsers at once locally. With Playwright's default (half the CPU threads: 12 on a 24-thread PC),
  // WSL launched a dozen browsers together and WebKit, the heaviest to start, timed out after 3 minutes.
  // GitHub's runners have 4 threads, so Playwright's default of 2 stays.
  workers: process.env.CI ? undefined : 4,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['github'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: `http://localhost:${port}`,
    trace: 'on-first-retry',
    // Each test starts without the service worker (it would cache the whole site first); offline.spec.ts allows it.
    serviceWorkers: 'block',
    launchOptions: {
      // The test browsers never use the computer's sound server (Stage 6.5.3). On WSL that's WSLg's PulseAudio,
      // which relays sound to Windows over Remote Desktop and can take many seconds to answer when a page creates
      // or starts its audio; the page waits for the answer, so its timers, key presses and sounds all stopped
      // (Play all stuck on Stop, Enter not taken for 20 s). An address with no server makes each browser give up
      // at once and play to a silent stand-in output, as on GitHub's runners, which have no sound server.
      // Proved on Ben's PC: the failing specs all passed with this set, and failed without it.
      env: { ...process.env, PULSE_SERVER: 'unix:/nonexistent' },
    },
  },
  webServer: {
    command: `pnpm exec wrangler dev --port ${port}`,
    url: `http://localhost:${port}`,
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
  projects: [
    // PW_CHROME_CHANNEL=chrome uses an installed Google Chrome instead of Playwright's own Chromium.
    { name: 'chromium', use: { ...devices['Desktop Chrome'], channel: process.env.PW_CHROME_CHANNEL }, testIgnore: TIMED },
    { name: 'firefox', use: { ...devices['Desktop Firefox'] }, testIgnore: TIMED },
    { name: 'webkit', use: { ...devices['Desktop Safari'] }, testIgnore: TIMED },
    // The smallest screen the spec designs for: an iPhone SE (2nd and 3rd generation, 375 × 667) in Safari with its
    // bars showing, which leaves 375 × 548 for the page. Playwright's own "iPhone SE" is the first generation's
    // whole screen, 320 × 568 (too tall, and it can't run iOS 16), so the size is set here (Stage 6.4).
    { name: 'iphone-se', use: { ...devices['iPhone SE (3rd gen)'], viewport: { width: 375, height: 548 } }, testIgnore: TIMED },
    // Measured timings (Stage 6.2) run alone, after every other test, so other browsers don't slow them down:
    // with four running at once on a small machine, a key press measured 96 ms instead of 16–32. If another test
    // fails, Playwright skips these in that run (a dependency failed); fix that first.
    {
      name: 'timing',
      use: { ...devices['Desktop Chrome'], channel: process.env.PW_CHROME_CHANNEL },
      testMatch: TIMED,
      dependencies: ['chromium', 'firefox', 'webkit', 'iphone-se'],
    },
  ],
})
