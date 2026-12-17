import {
  clipKey, emptyReview, parseReview, parseReviewed, REVIEW_STORAGE_KEY, REVIEW_STORAGE_VERSION, reviewStatus,
  type ClipMark, type ClipReviewState, type NotesLabels, type ReviewPage, type Verdict,
} from '~/utils/clipReview'
import { loadStored, saveStored } from '~/utils/storage'

/** A clip on the review page: what it shows, and the file it plays. */
export interface ReviewClip {
  id: string
  written: string
  name: string
  text: string
  src: string
  /** Audition clips: the voice's short name. */
  voice?: string
  /** Generated clips: the hash from content/recorded.json. */
  hash?: string
}

const state = ref<ClipReviewState>(emptyReview())

// Earlier reviews (content/reviewed.json, from pnpm reports), read at build time; none yet means nothing is
// approved. Only the review pages load this file.
const reviewedFile = import.meta.glob<unknown>('../../content/reviewed.json', { eager: true, import: 'default' })
const reviewed = parseReviewed(Object.values(reviewedFile)[0] ?? null)
let loaded = false

/**
 * The clip review page's marks (Stage 5.2), saved on this device as they change, so a checker can stop and
 * carry on later. Only the review page uses this; it never touches the learner's progress or settings.
 */
export function useClipReview() {
  if (import.meta.client && !loaded) {
    loaded = true
    state.value = parseReview(loadStored(REVIEW_STORAGE_KEY, REVIEW_STORAGE_VERSION))
    watch(state, value => saveStored(REVIEW_STORAGE_KEY, REVIEW_STORAGE_VERSION, value), { deep: true })
  }

  function markOf(clip: ReviewClip): ClipMark | undefined {
    return state.value.marks[clipKey(clip)]
  }

  /** Choosing the verdict a clip already has clears it, so a slip can be undone. */
  function setVerdict(clip: ReviewClip, verdict: Verdict) {
    const key = clipKey(clip)
    const current = state.value.marks[key]
    const { [key]: _, ...others } = state.value.marks
    state.value.marks = current?.verdict === verdict ? others : { ...others, [key]: { verdict, note: current?.note ?? '' } }
  }

  function setNote(clip: ReviewClip, note: string) {
    const mark = state.value.marks[clipKey(clip)]
    if (mark) mark.note = note
  }

  /** Clears one page's marks and comment (the voices page also its favourite), leaving the other page's. */
  function clear(page: ReviewPage, keys: readonly string[]) {
    const drop = new Set(keys)
    state.value = {
      ...state.value,
      marks: Object.fromEntries(Object.entries(state.value.marks).filter(([k]) => !drop.has(k))),
      favourite: page === 'voices' ? null : state.value.favourite,
      comments: { ...state.value.comments, [page]: '' },
    }
  }

  function setComment(page: ReviewPage, text: string) {
    state.value.comments = { ...state.value.comments, [page]: text }
  }

  /** The clip's standing from earlier reviews: approved (OK, unchanged since), disputed (marked wrong) or new. */
  const statusOf = (clip: ReviewClip) => reviewStatus(clipKey(clip), reviewed)
  const earlierOf = (clip: ReviewClip) => reviewed.marks[clipKey(clip)]

  return { state, markOf, setVerdict, setNote, setComment, clear, statusOf, earlierOf }
}

/**
 * Which clips a page shows (Stage 6.5.4): only new, changed or disputed ones, unless Show everything is on.
 */
export function useReviewFilter(clips: readonly ReviewClip[]) {
  const { statusOf } = useClipReview()
  const showAll = ref(false)
  const approved = clips.filter(c => statusOf(c) === 'approved').length
  const keep = (clip: ReviewClip) => showAll.value || statusOf(clip) !== 'approved'
  return { showAll, approved, keep }
}

const playing = ref<string | null>(null)
const playingList = ref<string | null>(null)
let audio: HTMLAudioElement | null = null
let run = 0

function stop() {
  run++
  audio?.pause()
  audio = null
  playing.value = null
  playingList.value = null
}

/** Plays one file to its end. Resolves false if it couldn't play or was stopped. */
function playOne(src: string, mine: number): Promise<boolean> {
  return new Promise((resolve) => {
    if (mine !== run) return resolve(false)
    const a = new Audio(src)
    audio = a
    playing.value = src
    const done = (ok: boolean) => {
      if (audio === a) playing.value = null
      resolve(ok && mine === run)
    }
    a.addEventListener('ended', () => done(true), { once: true })
    a.addEventListener('error', () => done(false), { once: true })
    a.play().catch(() => done(false))
  })
}

/** One clip at a time: starting any clip stops the last. `playAll` plays a list with a short gap between. */
export function useClipPlayer() {
  async function play(src: string) {
    stop()
    await playOne(src, run)
  }

  /** A clip that fails to play is skipped; Stop (or playing anything else) ends the list. */
  async function playAll(srcs: readonly string[], listId: string) {
    stop()
    const mine = run
    playingList.value = listId
    for (const src of srcs) {
      await playOne(src, mine)
      if (mine !== run) return
      await new Promise(r => setTimeout(r, 500))
    }
    if (mine === run) playingList.value = null
  }

  return { playing: readonly(playing), playingList: readonly(playingList), play, playAll, stop }
}

/** Today, as the notes' title shows it (8 December 2026). */
export function today(): string {
  return new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })
}

/** The notes' wording, from the translations. */
export function reviewLabels(t: (key: string, params?: Record<string, unknown>) => string, title: string): NotesLabels {
  return {
    title,
    audition: t('clipReview.notes.audition'),
    favourite: t('clipReview.notes.favourite'),
    clips: t('clipReview.notes.clipsNoVoice'),
    checked: counts => t('clipReview.notes.checked', counts),
    wrong: t('clipReview.notes.wrong'),
    noNote: t('clipReview.notes.noNote'),
    comment: t('clipReview.notes.comment'),
  }
}
