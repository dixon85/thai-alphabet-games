import { createHash } from 'node:crypto'
import { describe, expect, it } from 'vitest'
import { contentSecurityPolicy, headersFile, inlineScriptHashes, isNoindexPage, NOINDEX_PAGES } from '../../modules/static-host/headers'
import { fontPreloads, withFontPreloads } from '../../modules/static-host/fonts'
import { isNoindex, isPagePath, robotsWithSitemap, sitemap } from '../../modules/static-host/sitemap'
import { isIndexableSite, siteUrlProblem } from '#shared/utils/siteIndexing'

const sha = (text: string) => `'sha256-${createHash('sha256').update(text, 'utf8').digest('base64')}'`

describe('isIndexableSite', () => {
  it('indexes only a real domain', () => {
    expect(isIndexableSite('https://thaialphabet.com')).toBe(true)
    expect(isIndexableSite('https://www.thaialphabet.com/')).toBe(true)
  })

  it('keeps workers.dev addresses (the trial and every preview) out of search results', () => {
    expect(isIndexableSite('https://thai-alphabet.ben.workers.dev')).toBe(false)
    expect(isIndexableSite('https://abc123-thai-alphabet.ben.workers.dev')).toBe(false)
  })

  it('keeps local builds and nonsense out of search results', () => {
    expect(isIndexableSite('http://localhost:3000')).toBe(false)
    expect(isIndexableSite('http://127.0.0.1:8787')).toBe(false)
    expect(isIndexableSite('not a url')).toBe(false)
  })
})

describe('inlineScriptHashes', () => {
  it('hashes the inline scripts a browser runs, import maps included', () => {
    const html = [
      '<script>window.a=1</script>',
      '<script type="module">import "x"</script>',
      '<script type="importmap">{"imports":{}}</script>',
    ].join('')
    expect(inlineScriptHashes(html)).toEqual([sha('window.a=1'), sha('import "x"'), sha('{"imports":{}}')])
  })

  it('skips external scripts, empty ones and data blocks that never run', () => {
    const html = [
      '<script type="module" src="/_nuxt/a.js" crossorigin></script>',
      '<script></script>',
      '<script type="application/json" id="__NUXT_DATA__">[1]</script>',
      '<script type="application/ld+json">{"@type":"WebSite"}</script>',
    ].join('')
    expect(inlineScriptHashes(html)).toEqual([])
  })

  it('hashes the exact text, attributes and all', () => {
    const body = 'try{var s=JSON.parse(localStorage.getItem(\'x\')||\'{}\')}catch(e){}'
    expect(inlineScriptHashes(`<script data-hid="theme">${body}</script>`)).toEqual([sha(body)])
  })
})

describe('headersFile', () => {
  it('allows scripts only from the site and by hash', () => {
    const csp = contentSecurityPolicy(['\'sha256-abc=\''])
    expect(csp).toContain('script-src \'self\' \'sha256-abc=\'')
    expect(csp).not.toMatch(/script-src[^;]*unsafe-inline/)
    expect(csp).toContain('object-src \'none\'')
    expect(csp).toContain('frame-ancestors \'none\'')
  })

  // Each protection Mozilla's HTTP Observatory checks (Non-functional spec → Security: A+), from MDN's guidance.
  // The grade itself comes from scanning the live site: .github/workflows/observatory.yml.
  it('sends every protection the Observatory checks for, on every page', () => {
    const file = headersFile({ scriptHashes: ['\'sha256-abc=\''], indexable: true, analyticsScript: 'https://cloud.umami.is/script.js' })
    const all = file.split('\n/_nuxt/*')[0]!
    const csp = all.match(/Content-Security-Policy: (.*)/)![1]!
    // Content-Security-Policy: no inline or eval scripts (inline styles only, which Vue needs), nothing over http.
    expect(csp).not.toMatch(/'unsafe-eval'|script-src[^;]*'unsafe-inline'|http:/)
    expect(csp).toMatch(/default-src 'self'/)
    expect(csp).toMatch(/object-src 'none'/)
    expect(csp).toMatch(/base-uri 'self'/)
    // Clickjacking: framing refused both ways.
    expect(csp).toMatch(/frame-ancestors 'none'/)
    expect(all).toMatch(/X-Frame-Options: DENY/)
    // HTTPS for at least six months (a year), MIME sniffing off, a private referrer policy, its own window.
    const hsts = Number(all.match(/Strict-Transport-Security: max-age=(\d+)/)![1])
    expect(hsts).toBeGreaterThanOrEqual(15_768_000)
    expect(all).toMatch(/X-Content-Type-Options: nosniff/)
    expect(all).toMatch(/Referrer-Policy: (no-referrer|same-origin|strict-origin|strict-origin-when-cross-origin)\n/)
    expect(all).toMatch(/Cross-Origin-Opener-Policy: same-origin\n/)
    // No cookies are set and nothing is shared with other sites.
    expect(file).not.toMatch(/Set-Cookie|Access-Control-Allow-Origin/i)
  })

  it('adds noindex only when the site is not indexable', () => {
    expect(headersFile({ scriptHashes: [], indexable: false })).toContain('X-Robots-Tag: noindex')
    // On a real domain, only the pages in NOINDEX_PAGES (tested below) are kept out, not the whole site.
    const siteWide = headersFile({ scriptHashes: [], indexable: true }).split('\n/_nuxt/*')[0]!
    expect(siteWide).not.toContain('X-Robots-Tag')
  })

  it('caches hashed build files for a year', () => {
    expect(headersFile({ scriptHashes: [], indexable: true })).toMatch(/\/_nuxt\/\*\n {2}Cache-Control: public, max-age=31536000, immutable/)
  })
})

describe('siteUrlProblem', () => {
  it('accepts this Worker\'s address, its previews, a domain and local builds', () => {
    for (const url of [
      'https://thai-alphabet-games.ben-dixon-dev.workers.dev',
      'https://try-x-thai-alphabet-games.ben-dixon-dev.workers.dev',
      'https://thaialphabet.example',
      'http://localhost:3000',
    ]) expect(siteUrlProblem(url, 'thai-alphabet-games'), url).toBeNull()
  })

  it('refuses another Worker\'s address, saying what to set', () => {
    const problem = siteUrlProblem('https://thai-alphabet.ben-dixon-dev.workers.dev', 'thai-alphabet-games')
    expect(problem).toContain('"thai-alphabet"')
    expect(problem).toContain('https://thai-alphabet-games.<your-subdomain>.workers.dev')
    expect(siteUrlProblem('not a url', 'thai-alphabet-games')).toContain('isn\'t a web address')
  })
})

describe('sitemap', () => {
  it('lists each page once, in order, at the site\'s address', () => {
    const xml = sitemap('https://thai-alphabet.example/', ['/about', '/', '/explore/letters/ko-kai', '/about'])
    expect(xml.match(/<loc>[^<]+<\/loc>/g)).toEqual([
      '<loc>https://thai-alphabet.example/</loc>',
      '<loc>https://thai-alphabet.example/about</loc>',
      '<loc>https://thai-alphabet.example/explore/letters/ko-kai</loc>',
    ])
    expect(xml).toMatch(/^<\?xml version="1.0" encoding="UTF-8"\?>\n<urlset xmlns="http:\/\/www.sitemaps.org\/schemas\/sitemap\/0.9">/)
  })

  it('leaves out noindex pages, files and Nuxt\'s own routes', () => {
    expect(isNoindex('<meta name="robots" content="noindex, nofollow">')).toBe(true)
    expect(isNoindex('<meta name="robots" content="index, follow">')).toBe(false)
    for (const path of ['/', '/about', '/explore/vowels/sara-a']) expect(isPagePath(path), path).toBe(true)
    for (const path of ['/404', '/200', '/_payload.json', '/__nuxt_error', '/robots.txt', '/sw.js']) expect(isPagePath(path), path).toBe(false)
  })

  it('adds the sitemap to robots.txt', () => {
    expect(robotsWithSitemap('User-agent: *\nDisallow: /settings\n', 'https://thai-alphabet.example'))
      .toBe('User-agent: *\nDisallow: /settings\n\nSitemap: https://thai-alphabet.example/sitemap.xml\n')
  })
})

describe('pages kept out of search', () => {
  it('match lessons, practice, results, the check, review and Settings, but not unit overviews', () => {
    for (const path of ['/settings', '/lessons/check', '/lessons/review', '/lessons/set-1/ko_kai', '/lessons/set-1/practice', '/lessons/set-1/results'])
      expect(isNoindexPage(path), path).toBe(true)
    for (const path of ['/', '/lessons', '/lessons/set-1', '/explore/letters/ko-kai', '/games/memory', '/settingsx'])
      expect(isNoindexPage(path), path).toBe(false)
  })

  it('send noindex as a header on a real domain, where the whole site isn\'t already noindex', () => {
    const real = headersFile({ scriptHashes: [], indexable: true })
    for (const path of NOINDEX_PAGES) expect(real).toContain(`${path}\n  X-Robots-Tag: noindex`)
    const trial = headersFile({ scriptHashes: [], indexable: false })
    expect(trial).not.toContain('/settings\n')
  })
})

describe('font preloads for browser-rendered pages', () => {
  const link = '<link rel="preload" as="font" type="font/woff2" href="/_nuxt/sarabun-latin-400-normal.abc.woff2" crossorigin="anonymous">'
  it('finds a page\'s font preloads, and only those', () => {
    expect(fontPreloads(`<head>${link}<link rel="preload" as="style" href="/a.css"></head>`)).toEqual([link])
  })

  it('adds them to a shell without its own, at the start of its head', () => {
    expect(withFontPreloads('<html><head><title>x</title></head>', [link])).toBe(`<html><head>${link}<title>x</title></head>`)
    expect(withFontPreloads(`<head>${link}</head>`, [link])).toBe(`<head>${link}</head>`)
    expect(withFontPreloads('<head></head>', [])).toBe('<head></head>')
  })
})
