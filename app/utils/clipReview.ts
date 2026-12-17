// The clip review page's marks (Stage 5.2): stored on the checker's device and turned into notes to send to Ben.

export type Verdict = 'ok' | 'wrong'

export interface ClipMark {
  verdict: Verdict
  note: string
}

/** The two review pages (Stage 5.3.3): choosing a voice, then checking every clip in it. */
export type ReviewPage = 'voices' | 'clips'

export interface ClipReviewState {
  /** Keyed by clipKey(). */
  marks: Record<string, ClipMark>
  /** The reviewer's name, sent with each review (Stage 6.5.4). */
  reviewer: string
  /** When each page last sent its marks (ISO), and the reference it got. */
  lastSent: Partial<Record<ReviewPage, { at: string, ref: string }>>
  /** The audition voice the checker likes best (short name, e.g. 'Kore'). */
  favourite: string | null
  /** Anything else they want to say, per page. */
  comments: Partial<Record<ReviewPage, string>>
}

/** Stored through utils/storage (tag:v1:clip-review), on the checker's device only. */
export const REVIEW_STORAGE_KEY = 'clip-review'
export const REVIEW_STORAGE_VERSION = 1

export function emptyReview(): ClipReviewState {
  return { marks: {}, reviewer: '', lastSent: {}, favourite: null, comments: {} }
}

/**
 * A clip's key. Generated clips include their hash, so a regenerated clip (new text or voice) shows as unchecked
 * and its old mark drops out of the notes. Audition clips are keyed by voice.
 */
export function clipKey(clip: { id: string, voice?: string, hash?: string }): string {
  return clip.voice ? `audition:${clip.voice}:${clip.id}` : `clip:${clip.id}:${clip.hash ?? ''}`
}

/** Reads stored marks, keeping only well-formed entries. */
export function parseReview(data: unknown): ClipReviewState {
  const state = emptyReview()
  if (!data || typeof data !== 'object') return state
  const d = data as Partial<Record<keyof ClipReviewState | 'comment', unknown>>
  if (d.marks && typeof d.marks === 'object') {
    for (const [key, mark] of Object.entries(d.marks as Record<string, unknown>)) {
      const m = mark as Partial<ClipMark> | null
      if ((m?.verdict === 'ok' || m?.verdict === 'wrong') && typeof (m.note ?? '') === 'string') {
        state.marks[key] = { verdict: m.verdict, note: m.note ?? '' }
      }
    }
  }
  if (typeof d.favourite === 'string') state.favourite = d.favourite
  if (typeof d.reviewer === 'string') state.reviewer = d.reviewer.slice(0, 100)
  if (d.lastSent && typeof d.lastSent === 'object') {
    for (const page of ['voices', 'clips'] as const) {
      const sent = (d.lastSent as Record<string, { at?: unknown, ref?: unknown } | undefined>)[page]
      if (typeof sent?.at === 'string' && typeof sent.ref === 'string') state.lastSent[page] = { at: sent.at, ref: sent.ref }
    }
  }
  if (d.comments && typeof d.comments === 'object') {
    for (const page of ['voices', 'clips'] as const) {
      const c = (d.comments as Record<string, unknown>)[page]
      if (typeof c === 'string') state.comments[page] = c
    }
  }
  // Before 5.3.3 there was one page and one comment.
  const old = (d as { comment?: unknown }).comment
  if (typeof old === 'string' && old && !state.comments.clips) state.comments.clips = old
  return state
}

/** One clip as the notes describe it. */
export interface NotesClip {
  id: string
  written: string
  name: string
  text: string
  voice?: string
  hash?: string
}

export interface NotesLabels {
  title: string
  favourite: string
  audition: string
  clips: string
  checked: (counts: { checked: number, total: number, ok: number, wrong: number }) => string
  wrong: string
  noNote: string
  comment: string
}

function wrongLines(clips: readonly NotesClip[], state: ClipReviewState, noNote: string): string[] {
  return clips.flatMap((clip) => {
    const mark = state.marks[clipKey(clip)]
    if (mark?.verdict !== 'wrong') return []
    const voice = clip.voice ? `${clip.voice} · ` : ''
    return [`- ${voice}${clip.written} ${clip.name} [${clip.id}] “${clip.text}”: ${mark.note.trim() || noNote}`]
  })
}

/**
 * Plain-text notes for the checker to paste into a message: the favourite voice, every clip marked wrong with
 * its id (so it can be respelled and regenerated) and the text the voice read, and how many were checked.
 */
export function reviewNotes(audition: readonly NotesClip[], clips: readonly NotesClip[], state: ClipReviewState, labels: NotesLabels, comment = ''): string {
  const out = [labels.title]
  if (audition.length) {
    out.push('', `${labels.audition}`)
    if (state.favourite) out.push(`${labels.favourite}: ${state.favourite}`)
    const wrong = wrongLines(audition, state, labels.noNote)
    if (wrong.length) out.push(labels.wrong, ...wrong)
  }
  if (clips.length) {
    const marks = clips.map(c => state.marks[clipKey(c)]).filter(m => m !== undefined)
    const ok = marks.filter(m => m.verdict === 'ok').length
    out.push('', labels.clips, labels.checked({ checked: marks.length, total: clips.length, ok, wrong: marks.length - ok }))
    const wrong = wrongLines(clips, state, labels.noNote)
    if (wrong.length) out.push(labels.wrong, ...wrong)
  }
  if (comment.trim()) out.push('', `${labels.comment}:`, comment.trim())
  return out.join('\n')
}

/**
 * Earlier reviews (Stage 6.5.4): content/reviewed.json, written by `pnpm reports` from every review sent and
 * committed with the code. For each clip key (its id and fingerprint), the newest verdict anyone sent. A clip
 * marked OK is approved and not shown again until it changes (a new recording has a new hash, so a new key); one
 * marked wrong stays, with the note, until it's fixed or someone marks it OK. Reviewers' names aren't kept here:
 * the repository is public.
 */
export interface ReviewedMark {
  verdict: Verdict
  note: string
  /** When it was sent (ISO). */
  at: string
}

export interface ReviewedFile {
  marks: Record<string, ReviewedMark>
}

export type ReviewStatus = 'approved' | 'disputed' | 'new'

export function reviewStatus(key: string, reviewed: ReviewedFile | null): ReviewStatus {
  const mark = reviewed?.marks[key]
  return !mark ? 'new' : mark.verdict === 'ok' ? 'approved' : 'disputed'
}

/** Reads content/reviewed.json, keeping only well-formed entries. */
export function parseReviewed(data: unknown): ReviewedFile {
  const out: ReviewedFile = { marks: {} }
  const marks = (data as { marks?: unknown } | null)?.marks
  if (!marks || typeof marks !== 'object') return out
  for (const [key, mark] of Object.entries(marks as Record<string, Partial<ReviewedMark> | null>)) {
    if ((mark?.verdict === 'ok' || mark?.verdict === 'wrong') && typeof mark.at === 'string') {
      out.marks[key] = { verdict: mark.verdict, note: typeof mark.note === 'string' ? mark.note : '', at: mark.at }
    }
  }
  return out
}

/** A send's marks folded into the record: per key, the newest verdict wins. Returns a new record. */
export function mergeReviewed(reviewed: ReviewedFile, marks: readonly { key: string, verdict: Verdict, note: string }[], at: string): ReviewedFile {
  const out: ReviewedFile = { marks: { ...reviewed.marks } }
  for (const m of marks) {
    const current = out.marks[m.key]
    if (!current || current.at <= at) out.marks[m.key] = { verdict: m.verdict, note: m.note, at }
  }
  return out
}
