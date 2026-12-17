import { json, refuseReportRequest, reportKey, type FeedbackStore } from './feedback'

/**
 * Review pages' reports (Stage 6.5.4): the voice choice and the clip check send their marks to the site's own
 * Worker (POST /api/review), saved in the same KV store as problem reports under their own label, one entry per
 * send. A reviewer can send part-way ("what I've done so far") and again later: each send is kept, and the
 * newest mark for each clip wins when `pnpm reports` adds them to content/reviewed.json.
 */

export const REVIEW_KINDS = ['voices', 'clips'] as const
export type ReviewKind = (typeof REVIEW_KINDS)[number]

export const REVIEW_LIMITS = {
  /** Bytes in a request: 329 clips with notes is a few kilobytes. */
  request: 512 * 1024,
  marks: 3000,
  note: 1000,
  comment: 4000,
  name: 100,
} as const

export interface ReviewMark {
  /** clipKey(): the clip and, for generated clips, its hash (its fingerprint). */
  key: string
  verdict: 'ok' | 'wrong'
  note: string
}

/** What the page sends. */
export interface ReviewSubmission {
  kind: ReviewKind
  reviewer: string
  /** Sent before every item was marked. */
  partial: boolean
  marks: ReviewMark[]
  comment: string
  /** The voices page: the voice chosen. */
  favourite: string | null
  /** How many items the page showed, so a partial send says how far it got. */
  total: number
  appVersion: string
}

/** As saved. */
export interface ReviewReport extends ReviewSubmission {
  id: string
  receivedAt: string
}

const isString = (v: unknown, max: number): v is string => typeof v === 'string' && v.length <= max

/** The submission, if it's well formed; null otherwise. Strings are trimmed. */
export function checkReviewSubmission(raw: unknown): ReviewSubmission | null {
  if (!raw || typeof raw !== 'object') return null
  const r = raw as Record<string, unknown>
  if (!REVIEW_KINDS.includes(r.kind as ReviewKind)) return null
  if (!isString(r.reviewer, REVIEW_LIMITS.name) || !r.reviewer.trim()) return null
  if (typeof r.partial !== 'boolean') return null
  if (!isString(r.comment ?? '', REVIEW_LIMITS.comment)) return null
  if (r.favourite !== null && r.favourite !== undefined && !isString(r.favourite, 60)) return null
  if (typeof r.total !== 'number' || !Number.isInteger(r.total) || r.total < 0 || r.total > REVIEW_LIMITS.marks) return null
  if (!isString(r.appVersion ?? '', 40)) return null
  if (!Array.isArray(r.marks) || r.marks.length > REVIEW_LIMITS.marks) return null
  const marks: ReviewMark[] = []
  for (const m of r.marks as unknown[]) {
    const mark = m as Record<string, unknown> | null
    if (!mark || !isString(mark.key, 200) || !/^[\w:.-]+$/.test(mark.key)) return null
    if (mark.verdict !== 'ok' && mark.verdict !== 'wrong') return null
    if (!isString(mark.note ?? '', REVIEW_LIMITS.note)) return null
    marks.push({ key: mark.key, verdict: mark.verdict, note: ((mark.note as string | undefined) ?? '').trim() })
  }
  return {
    kind: r.kind as ReviewKind,
    reviewer: r.reviewer.trim(),
    partial: r.partial,
    marks,
    comment: ((r.comment as string | undefined) ?? '').trim(),
    favourite: (r.favourite as string | null | undefined) ?? null,
    total: r.total,
    appVersion: (r.appVersion as string | undefined) ?? '',
  }
}

/** Handles POST /api/review: 201 with the report's id, or an error the page maps to its own wording. */
export async function handleReviewRequest(request: Request, store: FeedbackStore | undefined, now = new Date()): Promise<Response> {
  const refused = refuseReportRequest(request, store, REVIEW_LIMITS.request)
  if (refused || !store) return refused ?? json(503, { error: 'unavailable' })
  let body: unknown
  try {
    const text = await request.text()
    if (text.length > REVIEW_LIMITS.request) return json(413, { error: 'too-large' })
    body = JSON.parse(text)
  }
  catch {
    return json(400, { error: 'invalid' })
  }
  const submission = checkReviewSubmission(body)
  if (!submission) return json(400, { error: 'invalid' })
  const id = crypto.randomUUID()
  const receivedAt = now.toISOString()
  const report: ReviewReport = { ...submission, id, receivedAt }
  try {
    await store.put(reportKey(submission.kind, receivedAt, id), JSON.stringify(report), { metadata: { reviewer: submission.reviewer } })
  }
  catch {
    return json(503, { error: 'unavailable' })
  }
  return json(201, { id })
}
