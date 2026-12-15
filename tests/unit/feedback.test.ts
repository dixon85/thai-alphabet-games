import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { cleanFeedbackContext, FEEDBACK_LIMITS, handleFeedbackRequest, type FeedbackReport } from '../../shared/utils/feedback'
import worker from '../../worker/index'

const ORIGIN = 'https://thai-alphabet-games.example.workers.dev'
const PNG = new Uint8Array([0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A, 0, 0, 0, 0])

function memoryStore() {
  const items = new Map<string, { value: string | ArrayBuffer, metadata?: Record<string, string> }>()
  return { items, put: async (key: string, value: string | ArrayBuffer, options?: { metadata?: Record<string, string> }) => void items.set(key, { value, metadata: options?.metadata }) }
}

function post(fields: Record<string, string | Blob>, headers: Record<string, string> = { origin: ORIGIN }) {
  const form = new FormData()
  for (const [k, v] of Object.entries(fields)) form.append(k, v)
  return new Request(`${ORIGIN}/api/feedback`, { method: 'POST', body: form, headers })
}

const valid = { type: 'content', message: 'ข is spelled wrong on card 3', context: JSON.stringify({ page: '/lessons/set-1/kho_khai', theme: 'dark' }) }

describe('POST /api/feedback', () => {
  it('saves a report, and its screenshot under a key of its own', async () => {
    const store = memoryStore()
    const res = await handleFeedbackRequest(post({ ...valid, contact: 'tester@example.com', screenshot: new File([PNG], 's.png', { type: 'image/png' }) }), store, new Date('2026-12-14T10:00:00Z'))
    expect(res.status).toBe(201)
    const { id } = await res.json() as { id: string }
    const report = JSON.parse(store.items.get(`report:2026-12-14T10:00:00.000Z:${id}`)!.value as string) as FeedbackReport
    expect(report).toMatchObject({ type: 'content', contact: 'tester@example.com', context: { page: '/lessons/set-1/kho_khai', theme: 'dark' }, screenshot: `shot:${id}`, screenshotType: 'image/png' })
    expect(store.items.get(`shot:${id}`)!.metadata).toEqual({ type: 'image/png' })
    expect(res.headers.get('cache-control')).toBe('no-store')
  })

  it('refuses another site\'s pages, other methods and other addresses', async () => {
    const store = memoryStore()
    expect((await handleFeedbackRequest(post(valid, { origin: 'https://elsewhere.example' }), store)).status).toBe(403)
    expect((await handleFeedbackRequest(post(valid, {}), store)).status).toBe(403)
    expect((await handleFeedbackRequest(new Request(`${ORIGIN}/api/feedback`), store)).status).toBe(405)
    expect((await handleFeedbackRequest(new Request(`${ORIGIN}/api/other`, { method: 'POST' }), store)).status).toBe(404)
    expect(store.items.size).toBe(0)
  })

  it('refuses a missing or too-long message, an unknown type and a file that isn\'t an image', async () => {
    const store = memoryStore()
    for (const bad of [
      { ...valid, message: '   ' },
      { ...valid, message: 'x'.repeat(FEEDBACK_LIMITS.message + 1) },
      { ...valid, type: 'spam' },
      { ...valid, context: 'not json' },
    ]) expect((await handleFeedbackRequest(post(bad), store)).status).toBe(400)
    const fake = new File([new TextEncoder().encode('<svg onload=alert(1)>')], 's.png', { type: 'image/png' })
    expect((await handleFeedbackRequest(post({ ...valid, screenshot: fake }), store)).status).toBe(400)
    expect(store.items.size).toBe(0)
  })

  it('tells a bot that filled the hidden field all went well, and keeps nothing', async () => {
    const store = memoryStore()
    expect((await handleFeedbackRequest(post({ ...valid, website: 'http://spam' }), store)).status).toBe(201)
    expect(store.items.size).toBe(0)
  })

  it('says unavailable when storage refuses (the free plan\'s daily writes used up) or isn\'t set up', async () => {
    const full = { put: async () => { throw new Error('KV put() limit exceeded for the day.') } }
    expect((await handleFeedbackRequest(post(valid), full)).status).toBe(503)
    expect((await handleFeedbackRequest(post(valid), undefined)).status).toBe(503)
  })

  it('is what the Worker runs', async () => {
    const store = memoryStore()
    expect((await worker.fetch(post(valid), { FEEDBACK: store })).status).toBe(201)
  })
})

describe('cleanFeedbackContext', () => {
  it('keeps short flat values and drops the rest', () => {
    expect(cleanFeedbackContext({ page: '/x', width: 320, tipsOn: true, nested: { a: 1 }, 'bad key': 'x', long: 'y'.repeat(400), nan: Number.NaN }))
      .toEqual({ page: '/x', width: 320, tipsOn: true, long: 'y'.repeat(300) })
    expect(cleanFeedbackContext([1, 2])).toEqual({})
  })
})

describe('pnpm feedback', () => {
  it('writes a report as a page to read, with its screenshot', async () => {
    const { reportMarkdown } = await import('../../scripts/feedback')
    const md = reportMarkdown({ id: 'abcdef12-0000', receivedAt: '2026-12-14T10:00:00.000Z', type: 'bug', message: 'Letter Rain froze\nafter level 3', contact: null, context: { page: '/games/letter-rain' }, screenshot: 'shot:abcdef12-0000', screenshotType: 'image/png' }, 'a.png')
    expect(md).toContain('# bug: Letter Rain froze')
    expect(md).toContain('- Reference: abcdef12')
    expect(md).toContain('![screenshot](./a.png)')
    expect(md).toContain('- page: /games/letter-rain')
  })
})

describe('wrangler.jsonc', () => {
  // Comments stripped (none of its strings hold //), so it parses as JSON.
  const config = JSON.parse(readFileSync(new URL('../../wrangler.jsonc', import.meta.url), 'utf8').replace(/^\s*\/\/.*$/gm, '').replace(/,(\s*[}\]])/g, '$1')) as {
    main: string, assets: { run_worker_first: string[] }, kv_namespaces: { binding: string, id: string, remote?: boolean }[]
  }

  it('runs the Worker only for /api/*, so pages and files stay free', () => {
    expect(config.main).toBe('./worker/index.ts')
    expect(config.assets.run_worker_first).toEqual(['/api/*'])
  })

  it('keeps tests off the real report store: no remote bindings', () => {
    const feedback = config.kv_namespaces.find(k => k.binding === 'FEEDBACK')!
    expect(feedback.id).toMatch(/^[0-9a-f]{32}$/)
    expect(feedback.remote, 'remove "remote": true: wrangler dev would write test reports into the real store').toBeUndefined()
  })
})
