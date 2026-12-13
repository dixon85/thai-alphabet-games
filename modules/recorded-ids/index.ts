import { fileURLToPath } from 'node:url'
import { addVitePlugin, defineNuxtModule } from 'nuxt/kit'
import { recordedIdsPlugin } from './plugin'

/** Serves `virtual:recorded-ids` (plugin.ts) to the app's build and its component tests. */
export default defineNuxtModule({
  meta: { name: 'recorded-ids' },
  setup() {
    addVitePlugin(recordedIdsPlugin(fileURLToPath(new URL('../../content/recorded.json', import.meta.url))) as Parameters<typeof addVitePlugin>[0])
  },
})
