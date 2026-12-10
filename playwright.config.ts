import { defineConfig, devices } from '@playwright/test'

// End-to-end tests run against the generated site served the way Cloudflare serves it: `wrangler dev` uses
// Cloudflare's own runtime with wrangler.jsonc, so routing, the 404 page and _headers behave as in production.
// Build first: `pnpm generate`, then `pnpm e2e`.
const port = 8787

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
  },
  webServer: {
    command: `pnpm exec wrangler dev --port ${port}`,
    url: `http://localhost:${port}`,
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
  projects: [
    // PW_CHROME_CHANNEL=chrome uses an installed Google Chrome instead of Playwright's own Chromium.
    { name: 'chromium', use: { ...devices['Desktop Chrome'], channel: process.env.PW_CHROME_CHANNEL } },
    { name: 'firefox', use: { ...devices['Desktop Firefox'] } },
    { name: 'webkit', use: { ...devices['Desktop Safari'] } },
    // The smallest screen the spec designs for (iPhone SE, Safari's engine).
    { name: 'iphone-se', use: { ...devices['iPhone SE'] } },
  ],
})
