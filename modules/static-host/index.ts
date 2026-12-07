import { rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { defineNuxtModule, useLogger } from 'nuxt/kit'
import { headersFile, inlineScriptHashes } from './headers'

/**
 * Prepares the generated site for Cloudflare's static hosting (`pnpm generate`).
 *
 * - Collects the hash of every inline script while pages are prerendered and writes Cloudflare's `_headers`
 *   file with the Content-Security-Policy built from them, so the policy always matches this build exactly.
 * - Adds `X-Robots-Tag: noindex` unless the site address is a real domain (shared/utils/siteIndexing.ts).
 * - On a build for a real domain, leaves out the voice audition (public/voice-review): only the clip review page
 *   uses it, and that page isn't built there (nuxt.config.ts). Nitro skips ignored files when it copies public/.
 * - Removes Nuxt's `200.html` fallback: every browser-only page is generated as its own file, and anything
 *   else should get the real 404 page (`404.html`, served by Cloudflare with a 404 status).
 *
 * Uses only Nitro's `prerender:route` and `prerender:done` hooks, which Nitro v2 and v3 both have.
 */
export default defineNuxtModule({
  meta: { name: 'static-host' },
  setup(_options, nuxt) {
    if (nuxt.options.dev) return
    const indexable = nuxt.options.runtimeConfig.public.indexable === true

    if (indexable) {
      nuxt.hook('nitro:config', (config) => {
        config.ignore = [...(config.ignore ?? []), 'public/voice-review/**']
      })
    }

    nuxt.hook('nitro:init', (nitro) => {
      const hashes = new Set<string>()

      nitro.hooks.hook('prerender:route', (route) => {
        if (route.fileName?.endsWith('.html') && typeof route.contents === 'string') {
          for (const hash of inlineScriptHashes(route.contents)) hashes.add(hash)
        }
      })

      nitro.hooks.hook('prerender:done', async () => {
        const dir = nitro.options.output.publicDir
        await writeFile(join(dir, '_headers'), headersFile({ scriptHashes: [...hashes].sort(), indexable }))
        await rm(join(dir, '200.html'), { force: true })
        useLogger('static-host').success(`Wrote _headers: ${hashes.size} inline script hash(es), ${indexable ? 'indexable' : 'noindex'}.`)
      })
    })
  },
})
