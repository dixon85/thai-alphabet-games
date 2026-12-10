import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, describe, expect, it } from 'vitest'
import { addressOf, precached, precacheList, servedManifest, workerScript } from '../../modules/static-host/serviceWorker'

describe('the service worker\'s list of files', () => {
  it('lists each file by the address it\'s served at', () => {
    expect(addressOf('index.html')).toBe('/')
    expect(addressOf('settings.html')).toBe('/settings')
    expect(addressOf('explore/letters/ko-kai.html')).toBe('/explore/letters/ko-kai')
    expect(addressOf('help/index.html')).toBe('/help')
    expect(addressOf('404.html')).toBe('/404')
    expect(addressOf('_nuxt/abc123.js')).toBe('/_nuxt/abc123.js')
    expect(addressOf('explore/letters/ko-kai/_payload.json')).toBe('/explore/letters/ko-kai/_payload.json')
  })

  it('leaves out Cloudflare\'s headers, the worker itself and the voice audition', () => {
    expect(['_headers', 'sw.js', '200.html', 'voice-review/kore/ko_kai.mp3'].filter(precached)).toEqual([])
    expect(['audio/ko_kai.mp3', 'manifest.webmanifest', 'icons/icon-512.png'].every(precached)).toBe(true)
  })

  const dir = mkdtemp(join(tmpdir(), 'site-'))
  afterAll(async () => rm(await dir, { recursive: true, force: true }))

  it('hashes every file, and a changed file makes a new version', async () => {
    const d = await dir
    await mkdir(join(d, 'audio'))
    await writeFile(join(d, 'index.html'), '<h1>Home</h1>')
    await writeFile(join(d, 'audio', 'ko_kai.mp3'), 'clip')
    await writeFile(join(d, '_headers'), '/*')
    const list = await precacheList(d)
    expect(Object.keys(list)).toEqual(['/', '/audio/ko_kai.mp3'])
    expect(list['/']).toMatch(/^[0-9a-f]{16}$/)

    const version = (script: string) => /const VERSION = '(\w+)'/.exec(script)![1]
    const first = workerScript(list, '// worker')
    await writeFile(join(d, 'index.html'), '<h1>Home, changed</h1>')
    const second = workerScript(await precacheList(d), '// worker')
    expect(version(first)).not.toBe(version(second))
    expect(second).toContain('// worker')
  })
})

describe('the manifest as served', () => {
  it('names the app by its full address, so a tab can tell it\'s installed', () => {
    const served = servedManifest({ id: '/', start_url: '/', name: 'Thai Alphabet' }, 'https://thai-alphabet-games.example.workers.dev')
    expect(served).toMatchObject({
      name: 'Thai Alphabet',
      related_applications: [{
        platform: 'webapp',
        url: 'https://thai-alphabet-games.example.workers.dev/manifest.webmanifest',
        id: 'https://thai-alphabet-games.example.workers.dev/',
      }],
    })
  })
})
