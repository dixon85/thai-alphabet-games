/**
 * Tester feedback (Stage 6.5): what a report holds, and the Worker's handling of POST /api/feedback.
 *
 * The site is static, so the only code that runs on Cloudflare is worker/index.ts, and only for /api/* addresses
 * (wrangler.jsonc, run_worker_first): every page and file is still served free from the static assets. A report
 * is saved in Workers KV, with its screenshot (if any) under a key of its own; `pnpm reports` downloads them.
 * Everything here is checked again on the server: a browser's checks are a convenience, not a guarantee.
 */

export const FEEDBACK_TYPES = ['bug', 'content', 'idea'] as const
export type FeedbackType = (typeof FEEDBACK_TYPES)[number]

export const FEEDBACK_LIMITS = {
  /** Characters in the message. */
  message: 4000,
  /** Characters in the optional contact (an email address or a name). */
  contact: 200,
  /** Characters in the automatic details, as JSON. */
  context: 4000,
  /** Bytes in a screenshot, after the browser has shrunk it. */
  screenshot: 5 * 1024 * 1024,
  /** Bytes in the whole request. */
  request: 6 * 1024 * 1024,
} as const

/** The automatic details: short text, numbers and yes/no values only. */
export type FeedbackContext = Record<string, string | number | boolean>

/** A report as it's saved. */
export interface FeedbackReport {
  id: string
  receivedAt: string
  type: FeedbackType
  message: string
  contact: string | null
  context: FeedbackContext
  /** The KV key of the screenshot, or null. */
  screenshot: string | null
  screenshotType: string | null
}

/** The part of a KV namespace this needs, so tests can pass a stand-in. */
export interface FeedbackStore {
  put: (key: string, value: string | ArrayBuffer, options?: { metadata?: Record<string, string> }) => Promise<void>
}

const SCREENSHOT_TYPES: Record<string, (b: Uint8Array) => boolean> = {
  'image/png': b => b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4E && b[3] === 0x47,
  'image/jpeg': b => b[0] === 0xFF && b[1] === 0xD8 && b[2] === 0xFF,
  'image/webp': b => b[0] === 0x52 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x46 && b[8] === 0x57 && b[9] === 0x45,
}

/** Keeps only flat, short values from the automatic details; anything else is dropped. */
export function cleanFeedbackContext(raw: unknown): FeedbackContext {
  const out: FeedbackContext = {}
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out
  for (const [key, value] of Object.entries(raw).slice(0, 40)) {
    if (!/^[a-zA-Z][\w.]{0,39}$/.test(key)) continue
    if (typeof value === 'string') out[key] = value.slice(0, 300)
    else if (typeof value === 'boolean' || (typeof value === 'number' && Number.isFinite(value))) out[key] = value
  }
  return out
}

/**
 * Every kind of report, each saved under its own label (Stage 6.5.4): problem reports, the two review pages,
 * and later the curriculum review and automatic error reports. `pnpm reports` puts each kind in its own folder.
 */
export const REPORT_KINDS = ['problem', 'voices', 'clips'] as const
export type ReportKind = (typeof REPORT_KINDS)[number]

/** A report's KV key: its kind, then the time it came in (so keys sort by time), then its id. */
export const reportKey = (kind: ReportKind, receivedAt: string, id: string) => `${kind}:${receivedAt}:${id}`

export const json = (status: number, body: unknown) => new Response(JSON.stringify(body), {
  status,
  headers: {
    'content-type': 'application/json; charset=utf-8',
    'cache-control': 'no-store',
    'x-content-type-options': 'nosniff',
  },
})

/**
 * Handles one request to /api/feedback. Answers 201 with the report's id, or an error with a short reason the
 * form maps to its own wording: method, origin, too-large, invalid, unavailable.
 */
/**
 * The checks every report request passes first: POST, from this site's own pages (a browser always sends Origin
 * with a POST from a page), not over `maxBytes`, and storage set up. Null when it may go on.
 */
export function refuseReportRequest(request: Request, store: FeedbackStore | undefined, maxBytes: number): Response | null {
  const url = new URL(request.url)
  if (request.method !== 'POST') return json(405, { error: 'method' })
  if (request.headers.get('origin') !== url.origin) return json(403, { error: 'origin' })
  if (Number(request.headers.get('content-length') ?? 0) > maxBytes) return json(413, { error: 'too-large' })
  if (!store) return json(503, { error: 'unavailable' })
  return null
}

export async function handleFeedbackRequest(request: Request, store: FeedbackStore | undefined, now = new Date()): Promise<Response> {
  const refused = refuseReportRequest(request, store, FEEDBACK_LIMITS.request)
  if (refused || !store) return refused ?? json(503, { error: 'unavailable' })

  let form: FormData
  try {
    form = await request.formData()
  }
  catch {
    return json(400, { error: 'invalid' })
  }
  const id = crypto.randomUUID()
  // A field people can't see: something that filled it in is a bot. It's told all went well, and nothing is kept.
  if (String(form.get('website') ?? '') !== '') return json(201, { id })

  const type = String(form.get('type') ?? '') as FeedbackType
  const message = String(form.get('message') ?? '').trim()
  const contact = String(form.get('contact') ?? '').trim()
  const contextText = String(form.get('context') ?? '{}')
  if (!FEEDBACK_TYPES.includes(type)) return json(400, { error: 'invalid' })
  if (!message || message.length > FEEDBACK_LIMITS.message) return json(400, { error: 'invalid' })
  if (contact.length > FEEDBACK_LIMITS.contact || contextText.length > FEEDBACK_LIMITS.context) return json(400, { error: 'invalid' })
  let context: FeedbackContext
  try {
    context = cleanFeedbackContext(JSON.parse(contextText))
  }
  catch {
    return json(400, { error: 'invalid' })
  }

  let shot: { bytes: ArrayBuffer, type: string } | null = null
  const file = form.get('screenshot')
  if (file && typeof file !== 'string' && file.size > 0) {
    if (file.size > FEEDBACK_LIMITS.screenshot) return json(413, { error: 'too-large' })
    const bytes = await file.arrayBuffer()
    const check = SCREENSHOT_TYPES[file.type]
    if (!check || !check(new Uint8Array(bytes, 0, Math.min(12, bytes.byteLength)))) return json(400, { error: 'invalid' })
    shot = { bytes, type: file.type }
  }

  const receivedAt = now.toISOString()
  const shotKey = shot ? `shot:${id}` : null
  const report: FeedbackReport = {
    id,
    receivedAt,
    type,
    message,
    contact: contact || null,
    context,
    screenshot: shotKey,
    screenshotType: shot?.type ?? null,
  }
  try {
    if (shot && shotKey) await store.put(shotKey, shot.bytes, { metadata: { type: shot.type } })
    await store.put(reportKey('problem', receivedAt, id), JSON.stringify(report), { metadata: { type } })
  }
  catch {
    // Most likely the free plan's 1,000 writes a day: the form offers to copy the report or email it instead.
    return json(503, { error: 'unavailable' })
  }
  return json(201, { id })
}
