import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vitest/config'
import { defineVitestProject } from '@nuxt/test-utils/config'
// With its extension: Vite's native config loader (to be the default) needs it (Stage 6.5.3).
import { recordedIdsPlugin } from './modules/recorded-ids/plugin.ts'

const alias = {
  '#content': fileURLToPath(new URL('./content', import.meta.url)),
  '#shared': fileURLToPath(new URL('./shared', import.meta.url)),
  '~': fileURLToPath(new URL('./app', import.meta.url)),
}

// Two projects: fast pure-logic tests in Node, and component tests inside a Nuxt environment (happy-dom).
export default defineConfig({
  test: {
    projects: [
      {
        resolve: { alias },
        plugins: [recordedIdsPlugin(fileURLToPath(new URL('./content/recorded.json', import.meta.url)))],
        test: {
          name: 'unit',
          include: ['tests/unit/**/*.test.ts'],
          environment: 'node',
        },
      },
      await defineVitestProject({
        test: {
          name: 'components',
          include: ['tests/components/**/*.test.ts'],
          environment: 'nuxt',
          environmentOptions: {
            nuxt: { domEnvironment: 'happy-dom' },
          },
        },
      }),
    ],
    // `pnpm coverage`. The logic (shared/utils, app/utils, content, app/stores) must keep 95% of its lines
    // tested (Non-functional spec → Maintainability). Composables and components are reported, not gated:
    // much of them is wiring to the browser, which the end-to-end tests cover.
    coverage: {
      provider: 'v8',
      include: ['shared/utils/**', 'app/utils/**', 'content/**', 'app/stores/**', 'app/composables/**', 'app/components/**'],
      // A summary in the terminal (and Cloudflare's build log); the full report in coverage/index.html.
      reporter: ['text-summary', 'html'],
      thresholds: {
        'shared/utils/**': { lines: 95 },
        'app/utils/**': { lines: 95 },
        'content/**': { lines: 95 },
        'app/stores/**': { lines: 95 },
      },
    },
  },
})
