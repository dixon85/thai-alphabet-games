import { describe, expect, it } from 'vitest'
import { checkReviewSubmission, handleReviewRequest, REVIEW_LIMITS, type ReviewReport } from '../../shared/utils/reviewReport'
import worker from '../../worker/index'

// Stage 6.5.4: the review pages send their marks to the Worker, one entry per send.

const ORIGIN = 'https://thai-alphabet-games.example.workers.dev'

function memoryStore() {
  const items = new Map<string, { value: string | ArrayBuffer, metadata?: Record<string, string> }>()
  return { items, put: async (key: string, value: string | ArrayBuffer, options?: { metadata?: Record<string, string> }) => void items.set(key, { value, metadata: options?.metadata }) }
}

const valid = {
  kind: 'clips',
  reviewer: ' Nok ',
  partial: true,
  marks: [{ key: 'clip:ko_kai:abc123', verdict: 'ok', note: '' }, { key: 'clip:kho_khai:def456', verdict: 'wrong', note: ' the tone is mid ' }],
  comment: '',
  favourite: null,
  total: 329,
  appVersion: '0.6.5',
}

const post = (body: unknown, origin = ORIGIN) => new Request(`${ORIGIN}/api/review`, { method: 'POST', body: JSON.stringify(body), headers: { origin, 'content-type': 'application/json' } })

describe('POST /api/review', () => {
  it('saves one entry per send, under its kind', async () => {
    const store = memoryStore()
    const res = await worker.fetch(post(valid), { FEEDBACK: store })
    expect(res.status).toBe(201)
    const { id } = await res.json() as { id: string }
    const [key, item] = [...store.items.entries()][0]!
    expect(key).toMatch(new RegExp(`^clips:\\d{4}-.+:${id}$`))
    const saved = JSON.parse(item.value as string) as ReviewReport
    expect(saved).toMatchObject({ kind: 'clips', reviewer: 'Nok', partial: true, total: 329 })
    expect(saved.marks[1]).toEqual({ key: 'clip:kho_khai:def456', verdict: 'wrong', note: 'the tone is mid' })
    expect(item.metadata).toEqual({ reviewer: 'Nok' })
  })

  it('refuses another site\'s page, a missing name, an unknown kind and a malformed mark', async () => {
    const store = memoryStore()
    expect((await handleReviewRequest(post(valid, 'https://elsewhere.example'), store)).status).toBe(403)
    for (const bad of [
      { ...valid, reviewer: '  ' },
      { ...valid, kind: 'problem' },
      { ...valid, marks: [{ key: 'clip:x', verdict: 'maybe', note: '' }] },
      { ...valid, marks: [{ key: '<script>', verdict: 'ok', note: '' }] },
      { ...valid, marks: [{ key: 'clip:x', verdict: 'wrong', note: 'x'.repeat(REVIEW_LIMITS.note + 1) }] },
    ]) expect((await handleReviewRequest(post(bad), store)).status).toBe(400)
    expect((await handleReviewRequest(new Request(`${ORIGIN}/api/review`, { method: 'POST', body: 'not json', headers: { origin: ORIGIN } }), store)).status).toBe(400)
    expect(store.items.size).toBe(0)
  })

  it('says unavailable when storage refuses', async () => {
    const full = { put: async () => { throw new Error('limit') } }
    expect((await handleReviewRequest(post(valid), full)).status).toBe(503)
  })
})

describe('checkReviewSubmission', () => {
  it('keeps the voice chosen on the voices page', () => {
    expect(checkReviewSubmission({ ...valid, kind: 'voices', favourite: 'Kore', marks: [] })).toMatchObject({ kind: 'voices', favourite: 'Kore' })
  })
})
