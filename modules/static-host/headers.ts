import { createHash } from 'node:crypto'

/**
 * Script types the browser runs, so the Content-Security-Policy's script-src governs them, inline import maps
 * included. Data blocks such as Nuxt's payload (application/json) and JSON-LD are never run, so they need no hash.
 */
const RUN_TYPES = new Set(['', 'text/javascript', 'application/javascript', 'module', 'importmap', 'speculationrules'])

/** The CSP hash (`'sha256-…'`) of every inline script in a page that the browser would run. */
export function inlineScriptHashes(html: string): string[] {
  const hashes: string[] = []
  for (const match of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)) {
    const attrs = match[1] ?? ''
    const body = match[2] ?? ''
    if (body === '' || /\bsrc\s*=/i.test(attrs)) continue
    const type = (/\btype\s*=\s*["']?([^"'\s>]+)/i.exec(attrs)?.[1] ?? '').toLowerCase()
    if (!RUN_TYPES.has(type)) continue
    hashes.push(`'sha256-${createHash('sha256').update(body, 'utf8').digest('base64')}'`)
  }
  return hashes
}

export interface HeadersOptions {
  /** Hashes of every inline script in the generated pages. */
  scriptHashes: readonly string[]
  /** The analytics script's address (Stage 5.5), when analytics are on; its hosts are allowed. */
  analyticsScript?: string | null
  /** False on workers.dev and local builds: every response then carries `X-Robots-Tag: noindex`. */
  indexable: boolean
}

/**
 * The Content-Security-Policy. Everything comes from the site itself: scripts by file or by hash, never inline
 * by permission. Styles allow 'unsafe-inline' because Vue renders `style` attributes and Nuxt inlines component
 * CSS into prerendered pages; style injection is far less dangerous than script injection.
 */
export function contentSecurityPolicy(scriptHashes: readonly string[], analyticsScript: string | null = null): string {
  const analytics = analyticsScript ? analyticsHosts(analyticsScript) : null
  return [
    `default-src 'self'`,
    `script-src 'self'${analytics ? ` ${analytics.script}` : ''} ${[...scriptHashes].join(' ')}`.trim(),
    `style-src 'self' 'unsafe-inline'`,
    `img-src 'self'`,
    `font-src 'self'`,
    `media-src 'self'`,
    `connect-src 'self'${analytics ? ` ${analytics.connect.join(' ')}` : ''}`,
    `manifest-src 'self'`,
    `worker-src 'self'`,
    `object-src 'none'`,
    `base-uri 'self'`,
    `form-action 'self'`,
    `frame-ancestors 'none'`,
  ].join('; ')
}

/**
 * The hosts the analytics script needs (Stage 5.5): it loads from its own host, and sends to that host or, for
 * Umami Cloud, to gateway.umami.is (where cloud.umami.is's script posts its events).
 */
export function analyticsHosts(scriptUrl: string): { script: string, connect: string[] } {
  const origin = new URL(scriptUrl).origin
  const connect = origin === 'https://cloud.umami.is' ? [origin, 'https://gateway.umami.is'] : [origin]
  return { script: origin, connect }
}

/** What the page may use: nothing that needs a permission, anywhere, except the microphone where `microphone`. */
export function permissionsPolicy(microphone = false): string {
  return `camera=(), microphone=(${microphone ? 'self' : ''}), geolocation=(), payment=(), usb=()`
}

/**
 * Cloudflare's `_headers` file: security headers on every response, long caching for hashed build files.
 * The audio latency test (/review/latency, Stage 5.4.3) needs the microphone: that page alone replaces the
 * Permissions-Policy (`! Name` removes a header an earlier rule set). It exists only on the trial site and
 * previews, so a build for the real domain has no such rule.
 */
/**
 * Pages kept out of search results on a real domain, in Cloudflare's _headers path syntax (`:name` is one part
 * of the address; only one `*` splat is allowed in a path, so two parts need placeholders). They depend on the learner's own progress, and are rendered in the browser
 * (`ssr: false` in nuxt.config.ts's routeRules), so their HTML can't carry a robots meta: the noindex goes in
 * an X-Robots-Tag header instead, which search engines read without running the page (Stage 6.2). robots.txt
 * lets them be crawled, or the header would never be seen. The sitemap leaves them out (sitemap.ts).
 */
export const NOINDEX_PAGES = ['/settings', '/lessons/check', '/lessons/review', '/lessons/:set/:item'] as const

/** Whether an address is one of NOINDEX_PAGES. */
export function isNoindexPage(path: string): boolean {
  return NOINDEX_PAGES.some(pattern => new RegExp(`^${pattern.replace(/:\w+/g, '[^/]+')}$`).test(path))
}

export function headersFile({ scriptHashes, indexable, analyticsScript = null }: HeadersOptions): string {
  const all = [
    `Content-Security-Policy: ${contentSecurityPolicy(scriptHashes, analyticsScript)}`,
    'Strict-Transport-Security: max-age=31536000',
    'X-Content-Type-Options: nosniff',
    'Referrer-Policy: strict-origin-when-cross-origin',
    `Permissions-Policy: ${permissionsPolicy()}`,
    'Cross-Origin-Opener-Policy: same-origin',
    'X-Frame-Options: DENY',
    ...(indexable ? [] : ['X-Robots-Tag: noindex']),
  ]
  return [
    '# Generated by modules/static-host at build time. Do not edit: changes are overwritten on the next build.',
    '/*',
    ...all.map(h => `  ${h}`),
    '',
    '# Build files have a content hash in their name, so a changed file always has a new address.',
    '/_nuxt/*',
    '  Cache-Control: public, max-age=31536000, immutable',
    '',
    '# The service worker: always checked, so a deploy reaches installed apps on their next start.',
    '/sw.js',
    '  Cache-Control: no-cache',
    '',
    ...(indexable
      ? [
          '# Pages that depend on the learner\'s progress stay out of search results (NOINDEX_PAGES).',
          ...NOINDEX_PAGES.flatMap(path => [path, '  X-Robots-Tag: noindex', '']),
        ]
      : [
          '# The audio latency test listens for its own clicks through the microphone.',
          '/review/latency',
          '  ! Permissions-Policy',
          `  Permissions-Policy: ${permissionsPolicy(true)}`,
          '',
        ]),
  ].join('\n')
}
