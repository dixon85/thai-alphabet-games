import { readFile, rm, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { defineNuxtModule, useLogger } from 'nuxt/kit'
import { headersFile, inlineScriptHashes, isNoindexPage } from './headers'
import { precacheList, servedManifest, workerScript } from './serviceWorker'
import { fontPreloads, withFontPreloads } from './fonts'
import { isNoindex, isPagePath, robotsWithSitemap, sitemap } from './sitemap'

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
 * - Adds the app's own address to the manifest, so a tab can tell whether it's installed (Stage 5.4.1).
 * - Gives the pages rendered in the browser (Settings, lessons: `ssr: false`) the same font preloads as the
 *   others (app.vue adds them while a page is prerendered, which a browser-only page's shell never is), so their
 *   text doesn't move when the fonts arrive (Stage 6.2.2, fonts.ts).
 * - On a build for a real domain, writes `sitemap.xml` with every page that may be indexed, and adds its address
 *   to `robots.txt` (Stage 6.2, sitemap.ts).
 * - Writes the service worker, `sw.js` (Stage 5.4): worker.js with the list of every file it caches for offline
 *   use and a hash of each (serviceWorker.ts), written last so the list is the finished build.
 *
 * Uses only Nitro's `prerender:route` and `prerender:done` hooks, which Nitro v2 and v3 both have.
 */
const here = dirname(fileURLToPath(import.meta.url))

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
      const indexablePages = new Set<string>()
      const preloads = new Set<string>()
      const shells: string[] = []

      nitro.hooks.hook('prerender:route', (route) => {
        if (route.fileName?.endsWith('.html') && typeof route.contents === 'string') {
          for (const hash of inlineScriptHashes(route.contents)) hashes.add(hash)
          if (isPagePath(route.route) && !isNoindex(route.contents) && !isNoindexPage(route.route)) indexablePages.add(route.route)
          const fonts = fontPreloads(route.contents)
          if (fonts.length) for (const link of fonts) preloads.add(link)
          else shells.push(route.fileName)
        }
      })

      nitro.hooks.hook('prerender:done', async () => {
        const dir = nitro.options.output.publicDir
        for (const file of shells) {
          const path = join(dir, file)
          await writeFile(path, withFontPreloads(await readFile(path, 'utf8'), [...preloads]))
        }
        await writeFile(join(dir, '_headers'), headersFile({
          scriptHashes: [...hashes].sort(),
          indexable,
          analyticsScript: nuxt.options.runtimeConfig.public.umamiWebsiteId ? String(nuxt.options.runtimeConfig.public.umamiScriptUrl) : null,
        }))
        await rm(join(dir, '200.html'), { force: true })
        const manifestFile = join(dir, 'manifest.webmanifest')
        const manifest = JSON.parse(await readFile(manifestFile, 'utf8')) as Record<string, unknown>
        await writeFile(manifestFile, `${JSON.stringify(servedManifest(manifest, String(nuxt.options.runtimeConfig.public.siteUrl)), null, 2)}\n`)
        const siteUrl = String(nuxt.options.runtimeConfig.public.siteUrl)
        if (indexable) {
          await writeFile(join(dir, 'sitemap.xml'), sitemap(siteUrl, indexablePages))
          const robotsFile = join(dir, 'robots.txt')
          await writeFile(robotsFile, robotsWithSitemap(await readFile(robotsFile, 'utf8'), siteUrl))
        }
        const list = await precacheList(dir)
        const worker = await readFile(join(here, 'worker.js'), 'utf8')
        await writeFile(join(dir, 'sw.js'), workerScript(list, worker))
        const logger = useLogger('static-host')
        logger.success(`Wrote _headers: ${hashes.size} inline script hash(es), ${indexable ? 'indexable' : 'noindex'}.`)
        if (indexable) logger.success(`Wrote sitemap.xml: ${indexablePages.size} pages.`)
        logger.success(`Wrote sw.js: ${Object.keys(list).length} files for offline use.`)
      })
    })
  },
})
