import { createHash } from 'node:crypto'
import { describe, expect, it } from 'vitest'
import { contentSecurityPolicy, headersFile, inlineScriptHashes } from '../../modules/static-host/headers'
import { isIndexableSite } from '#shared/utils/siteIndexing'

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

  it('adds noindex only when the site is not indexable', () => {
    expect(headersFile({ scriptHashes: [], indexable: false })).toContain('X-Robots-Tag: noindex')
    expect(headersFile({ scriptHashes: [], indexable: true })).not.toContain('X-Robots-Tag')
  })

  it('caches hashed build files for a year', () => {
    expect(headersFile({ scriptHashes: [], indexable: true })).toMatch(/\/_nuxt\/\*\n {2}Cache-Control: public, max-age=31536000, immutable/)
  })
})
