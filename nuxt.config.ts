import { fileURLToPath } from 'node:url'
import { allLessons, isGradedUnit, units } from './content/curriculum'
import { owner } from './content/owner'
import { version } from './package.json'
import { readFileSync } from 'node:fs'
import { isIndexableSite, siteUrlProblem } from './shared/utils/siteIndexing'

// The site's public address, set in the build environment (Workers Builds: NUXT_PUBLIC_SITE_URL). It is used for
// canonical links, and it decides indexing: only a real domain is indexable, never workers.dev or localhost.
const siteUrl = process.env.NUXT_PUBLIC_SITE_URL || 'http://localhost:3000'
const indexable = isIndexableSite(siteUrl)
// A workers.dev address must be this Worker's own (Stage 5.4.2): a wrong one once named the app by another
// Worker's address, so no browser could tell it was installed. Stop the build rather than deploy that.
const workerName = /"name"\s*:\s*"([^"]+)"/.exec(readFileSync(new URL('./wrangler.jsonc', import.meta.url), 'utf8'))?.[1] ?? ''
const siteProblem = siteUrlProblem(siteUrl, workerName)
if (siteProblem) throw new Error(siteProblem)
// The real domain must publish a postal address (E-Commerce Regulations 2002; Stage 5.5): content/owner.ts.
if (indexable && !owner.address) throw new Error('content/owner.ts has no address: a build for the real domain must publish a postal address (/privacy, /terms). Set owner.address, then build again.')

// Pages for the people checking the app before launch (/review/voices to choose a voice, then /review/clips to
// check every clip: Stage 5.2, split in 5.3.3). They
// are built for the trial site, previews and local work, and left out of a build for a real domain.
// /review/latency (Stage 5.4.3) measures how long sound takes to reach a speaker, e.g. a car's Bluetooth.
const reviewRoutes = indexable ? [] : ['/review/voices', '/review/clips', '/review/latency']

// Lessons, set practice and results render in the browser only (they depend on saved progress). Each one is
// still generated as its own app-shell file, so every lesson address exists on the static host and an unknown
// address gets the real 404 page.
const browserOnlyRoutes = [
  '/lessons/check',
  '/lessons/review',
  '/settings',
  ...allLessons.map(lesson => `/lessons/${lesson.id}`),
  ...units.filter(isGradedUnit).flatMap(unit => [`/lessons/${unit.id}/practice`, `/lessons/${unit.id}/results`]),
  ...reviewRoutes,
]

// https://nuxt.com/docs/api/configuration/nuxt-config
export default defineNuxtConfig({
  // Links fetch their page's code when hovered, focused or touched, not as soon as they're on screen: the
  // service worker caches the whole site after the first visit, so fetching every visible link's page too
  // only spent a phone's data twice (about 60 KB on each page, Stage 6.2).
  experimental: { defaults: { nuxtLink: { prefetchOn: { interaction: true, visibility: false } } } },
  compatibilityDate: '2026-11-01',

  modules: ['@pinia/nuxt', '@nuxtjs/i18n', '@nuxt/eslint'],

  devtools: { enabled: true },

  // Components are named by file name only (ThaiText, not CommonThaiText).
  components: [{ path: '~/components', pathPrefix: false }],

  typescript: {
    strict: true,
    typeCheck: false, // run with `npm run typecheck`
    tsConfig: {
      compilerOptions: {
        noUncheckedIndexedAccess: true,
      },
    },
    // This file imports the curriculum (to list the lesson pages), so the Node context needs the #shared alias.
    // The voice-clip and feedback scripts (scripts/) run in Node too, and so does the Worker (worker/, Stage 6.5)
    // as far as types go, so they are type-checked here.
    nodeTsConfig: {
      include: ['../scripts/**/*', '../worker/**/*'],
      compilerOptions: {
        paths: { '#shared': ['../shared'], '#shared/*': ['../shared/*'] },
      },
    },
  },

  css: [
    '@fontsource/sarabun/400.css',
    '@fontsource/sarabun/600.css',
    '@fontsource/sarabun/700.css',
    '@fontsource-variable/bricolage-grotesque/index.css',
    '~/assets/scss/main.scss',
  ],

  vite: {
    build: {
      rolldownOptions: {
        // Rolldown warns when JavaScript plugin hooks take most of the build time. Here they are Nuxt's own
        // (ssr-styles, resolve-externals) and Vite's Sass compile, which this project can't change, and the
        // whole client build takes about 4 s, so the report has nothing for us to act on.
        checks: { bundlerTimings: false },
      },
    },
    css: {
      preprocessorOptions: {
        scss: {
          // Tokens and mixins are available in every component's <style lang="scss">.
          additionalData: '@use "~/assets/scss/_tokens.scss" as *; @use "~/assets/scss/_mixins.scss" as *;\n',
        },
      },
    },
  },

  alias: {
    '#content': fileURLToPath(new URL('./content', import.meta.url)),
  },

  app: {
    head: {
      htmlAttrs: { lang: 'en' },
      meta: [
        { name: 'viewport', content: 'width=device-width, initial-scale=1' },
        { name: 'theme-color', content: '#10241f' },
        // The name under the icon on an iPhone or iPad home screen (Safari reads it from here, not the manifest).
        { name: 'apple-mobile-web-app-title', content: 'Thai Alphabet' },
      ],
      // Installing (Stage 5.4): the manifest, and the icon Safari puts on the home screen (square: iOS rounds it).
      link: [
        { rel: 'icon', type: 'image/svg+xml', href: '/favicon.svg' },
        { rel: 'manifest', href: '/manifest.webmanifest' },
        { rel: 'apple-touch-icon', href: '/apple-touch-icon.png' },
      ],
      // Applies the saved theme and motion choice before the first paint. Settings otherwise load after the
      // page has hydrated, so a learner who chose Dark on a light-mode device would see a white flash.
      // It also marks a returning learner (a lesson done, a placement or a set result; matched in the text, as
      // saved progress can hold thousands of answers), so /lessons can hide the new learner's choices before
      // they're painted (PathStart.vue). Tiny, synchronous and wrapped in try: storage may be blocked.
      script: [{
        key: 'theme',
        tagPriority: 'critical',
        innerHTML: `try{var s=JSON.parse(localStorage.getItem('tag:v1:settings')||'{}').data||{},r=document.documentElement;if(s.theme==='light'||s.theme==='dark')r.setAttribute('data-theme',s.theme);if(s.motion==='reduce'||s.motion==='full')r.setAttribute('data-motion',s.motion);var p=localStorage.getItem('tag:v1:progress')||'';if(/"lessons":\\{"|"placement":\\{|"results":\\[\\{/.test(p))r.setAttribute('data-learner','returning')}catch(e){}`,
      }],
    },
  },

  runtimeConfig: {
    public: {
      siteUrl,
      // Fixed at build time: the generated pages carry their robots meta and Cloudflare's _headers carries
      // X-Robots-Tag, both decided by this flag.
      indexable,
      // Written into every progress file, so a file can be traced to the app that saved it.
      appVersion: version,
      // Usage statistics (Stage 5.5): Umami Cloud's website id, set in Cloudflare's build variables. Empty: no
      // analytics at all (no script, no Settings switch, no allowance in the Content-Security-Policy).
      umamiWebsiteId: process.env.NUXT_PUBLIC_UMAMI_WEBSITE_ID ?? '',
      umamiScriptUrl: process.env.NUXT_PUBLIC_UMAMI_SCRIPT_URL || 'https://cloud.umami.is/script.js',
    },
  },

  i18n: {
    // Used for canonical and hreflang links.
    baseUrl: siteUrl,
    // English only at launch. Add a locale = add a folder in i18n/locales and one entry here.
    locales: [
      {
        code: 'en',
        language: 'en-GB',
        name: 'English',
        files: ['en/ui.json', 'en/content.json'],
      },
    ],
    defaultLocale: 'en',
    strategy: 'prefix_except_default',
    detectBrowserLanguage: false,
  },

  // Public pages are prerendered, unit overviews included. Lessons, set practice, results, the placement check,
  // Practise my weakest and settings depend on saved progress, so they render in the browser (ssr: false); each
  // is generated as an app shell (browserOnlyRoutes, above).
  routeRules: {
    '/': { prerender: true },
    // Unit overviews (/lessons/set-1) are found by the crawler from /lessons. Nitro v3 note: `**` also matches
    // nothing, and a rule with a parameter is never prerendered itself, so lesson pages use two single-segment
    // parameters, which match /lessons/set-1/ko_kai, /practice and /results but not /lessons/set-1.
    '/lessons': { prerender: true },
    '/lessons/check': { ssr: false },
    '/lessons/review': { ssr: false },
    '/lessons/:set/:item': { ssr: false },
    // …except a unit overview's own payload file, which that pattern would otherwise match (item =
    // "_payload.json"), so prerendering wrote it as a browser-only page and navigation got HTML, not JSON.
    '/lessons/:set/_payload.json': { ssr: true },
    '/about': { prerender: true },
    '/privacy': { prerender: true },
    '/terms': { prerender: true },
    '/accessibility': { prerender: true },
    '/explore/**': { prerender: true },
    '/games': { prerender: true },
    '/games/**': { prerender: true },
    '/settings': { ssr: false },
    '/help/**': { prerender: true },
    '/review/**': { ssr: false },
  },

  hooks: {
    // No <link rel="prefetch"> hints for the code a page might need later (a lesson's games, other layouts): the
    // browser would fetch them all when idle, which the service worker already does for the whole site after the
    // first visit (Stage 6.2). Code a page needs now keeps its modulepreload.
    'build:manifest'(manifest) {
      for (const entry of Object.values(manifest)) entry.prefetch = false
    },
    // A build for a real domain has no review pages at all (reviewRoutes, above), so their addresses get the 404
    // page. modules/static-host also leaves the voice audition (public/voice-review) out of that build.
    'pages:extend'(pages) {
      if (!indexable) return
      for (let i = pages.length - 1; i >= 0; i--) {
        if (pages[i]!.path.startsWith('/review')) pages.splice(i, 1)
      }
    },
    // Nuxt 4.7.1 still gives Vite its CSS source-map choice as css.devSourcemap, which Vite 8.4 deprecated in
    // favour of dev.sourcemap.css, so every build and dev start warned. Move the value to its new place before
    // Vite reads the config: same behaviour, no warning. Remove once Nuxt sets dev.sourcemap.css itself.
    'vite:extendConfig'(viteConfig) {
      const config = viteConfig as {
        css?: { devSourcemap?: boolean }
        dev?: { sourcemap?: boolean | { js?: boolean, css?: boolean } }
      }
      if (config.css?.devSourcemap === undefined) return
      const value = config.css.devSourcemap
      delete config.css.devSourcemap
      config.dev ??= {}
      if (typeof config.dev.sourcemap !== 'boolean') config.dev.sourcemap = { ...config.dev.sourcemap, css: value }
    },
  },

  // `pnpm generate` writes a static site to .output/public for Cloudflare (wrangler.jsonc).
  // modules/static-host adds Cloudflare's _headers file to it.
  nitro: {
    // Always the static preset. Without it, Nitro picks its Cloudflare preset when it sees Workers Builds
    // (WORKERS_CI), and writes a redirected Wrangler config (.output/server/wrangler.json) that `wrangler deploy`
    // then uses instead of wrangler.jsonc: fine while the site was files only, but its paths are relative to
    // .output/server, so it can't find worker/index.ts (Stage 6.5.1: "entry-point file … was not found").
    // The same build everywhere: local, GitHub Actions and Workers Builds.
    preset: 'static',
    prerender: {
      crawlLinks: true,
      routes: ['/', ...browserOnlyRoutes],
      failOnError: true,
      // /settings becomes settings.html, not settings/index.html. Cloudflare serves settings.html at /settings,
      // whereas a folder index would be served at /settings/ after a redirect that adds the slash.
      autoSubfolderIndex: false,
    },
  },

  eslint: {
    config: {
      stylistic: false,
    },
  },
})
