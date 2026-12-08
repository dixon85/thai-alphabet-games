import { itemForChar } from '#content/audio'
import { letterByChar } from '#content/letters'
import { words } from '#content/words'
import { drill } from './drills'
import { keyForChar } from './kedmanee'
import { shuffle, type Rng } from './random'

/** State of one typing run. Progress is per code point; a cluster such as น้ำ takes three keystrokes. */
export interface TypingState {
  text: string
  pos: number
  errors: number
  startedAt: number | null
  finishedAt: number | null
  /**
   * The speed clock. Only typing time counts: a gap between key presses counts at most GAP_CAP_MS (a learner
   * hunting 8 s for a key is timed honestly; a phone call isn't), and paused time never counts.
   * `activeMs` is the time counted up to `lastAt`, the last key press.
   */
  activeMs: number
  lastAt: number | null
  /** When paused: since when, and how much of the gap before it still counts (0 after an idle auto-pause). */
  pausedAt: number | null
  gapBeforePause: number
  /** Positions where the first keystroke was wrong. */
  missed: number[]
  /**
   * A wrong character still on screen, waiting to be deleted (Expert: mistakes must be fixed with
   * Backspace before typing on). Null when there is nothing to fix.
   */
  pending: string | null
}

export function newTypingState(text: string): TypingState {
  return { text, pos: 0, errors: 0, startedAt: null, finishedAt: null, activeMs: 0, lastAt: null, pausedAt: null, gapBeforePause: 0, missed: [], pending: null }
}

/** The longest gap between key presses that counts towards speed. */
export const GAP_CAP_MS = 10_000

/** The clock after a key press at `now`: the gap since the last one counts, up to the cap. */
function clockAt(state: TypingState, now: number): Pick<TypingState, 'startedAt' | 'activeMs' | 'lastAt'> {
  if (state.startedAt === null || state.lastAt === null) return { startedAt: now, activeMs: 0, lastAt: now }
  return { startedAt: state.startedAt, activeMs: state.activeMs + Math.min(Math.max(0, now - state.lastAt), GAP_CAP_MS), lastAt: now }
}

/**
 * Stop the clock. `rewind` (an automatic pause after a long idle): the gap since the last key press doesn't
 * count at all, as if the round paused right after it. Otherwise the gap so far still counts (up to the cap)
 * once typing resumes.
 */
export function pauseClock(state: TypingState, now: number, opts: { rewind?: boolean } = {}): TypingState {
  if (state.pausedAt !== null || state.finishedAt !== null) return state
  const gap = state.lastAt === null || opts.rewind ? 0 : Math.max(0, now - state.lastAt)
  return { ...state, pausedAt: now, gapBeforePause: gap }
}

/** Start the clock again: time spent paused is skipped. */
export function resumeClock(state: TypingState, now: number): TypingState {
  if (state.pausedAt === null) return state
  return { ...state, pausedAt: null, gapBeforePause: 0, lastAt: state.lastAt === null ? null : now - state.gapBeforePause }
}

/** `blocked`: a key pressed while a mistake is waiting to be deleted (nothing changes). */
export type KeyResult = 'correct' | 'wrong' | 'done' | 'ignored' | 'blocked'

/**
 * Apply one typed character. Pure: returns the new state and what happened.
 * With `mustFix`, a wrong character stays in place until `deleteBack` removes it.
 */
export function typeChar(state: TypingState, char: string, now: number, opts: { mustFix?: boolean } = {}): { state: TypingState, result: KeyResult } {
  if (state.finishedAt !== null || state.pausedAt !== null) return { state, result: 'ignored' }
  if (state.pending !== null) return { state, result: 'blocked' }
  const clock = clockAt(state, now)
  const expected = state.text[state.pos]
  if (char === expected) {
    const pos = state.pos + 1
    const done = pos >= state.text.length
    return { state: { ...state, ...clock, pos, finishedAt: done ? now : null }, result: done ? 'done' : 'correct' }
  }
  const missed = state.missed.includes(state.pos) ? state.missed : [...state.missed, state.pos]
  return { state: { ...state, ...clock, errors: state.errors + 1, missed, pending: opts.mustFix ? char : null }, result: 'wrong' }
}

/** Backspace: deletes a waiting mistake. Correct text is never deleted, so progress can't go backwards. */
export function deleteBack(state: TypingState): { state: TypingState, result: 'fixed' | 'ignored' } {
  if (state.pending === null) return { state, result: 'ignored' }
  return { state: { ...state, pending: null }, result: 'fixed' }
}

/** Typing time counted so far: up to the last key press, plus the current gap (capped) while it lasts. */
export function activeTime(state: TypingState, now: number): number {
  if (state.startedAt === null || state.lastAt === null) return 0
  if (state.finishedAt !== null) return state.activeMs
  const gap = state.pausedAt !== null ? state.gapBeforePause : Math.max(0, now - state.lastAt)
  return state.activeMs + Math.min(gap, GAP_CAP_MS)
}

/** Words per minute, counting 5 characters as a word, over typing time only (see TypingState). */
export function wpm(state: TypingState, now: number): number {
  const minutes = activeTime(state, now) / 60000
  return minutes > 0.01 ? Math.round(state.pos / 5 / minutes) : 0
}

/** First-keystroke accuracy, 0–1. */
export function accuracy(state: TypingState): number {
  if (state.pos === 0) return state.missed.length ? 0 : 1
  const missedSoFar = state.missed.filter(i => i < state.pos).length
  return (state.pos - missedSoFar) / state.pos
}

/** First-try result for every consonant typed, for grading (letter id, correct). */
export function consonantResults(state: TypingState): { letterId: string, correct: boolean }[] {
  const out: { letterId: string, correct: boolean }[] = []
  for (let i = 0; i < state.pos; i++) {
    const letter = letterByChar.get(state.text[i]!)
    if (letter) out.push({ letterId: letter.id, correct: !state.missed.includes(i) })
  }
  return out
}

export interface TypingLesson {
  id: string
  /** Characters to drill; null = whole words. */
  chars: string | null
}

export const typingLessons: readonly TypingLesson[] = [
  { id: 'home', chars: 'ฟหกดเ้่าสวง' },
  { id: 'top', chars: 'ๆไำพะัีรนยบล' },
  { id: 'bottom', chars: 'ผปแอิืทมใฝ' },
  { id: 'number', chars: 'ภถุึคตจขช' },
  { id: 'shift', chars: 'ฆฏโฌ็๋ษศซฎฑธ๊ณญฐฉฮ์ฒฬ' },
  { id: 'all', chars: 'ฟหกดเ้่าสวงไำพะัีรนยบลผปแอิืทมใฝภถุึคตจขช' },
  { id: 'words', chars: null },
]

/** Text for a lesson: a drill of its characters (keys), or ten random words. */
export function lessonText(lesson: TypingLesson, rng: Rng = Math.random): TypingPart[] {
  if (lesson.chars === null) return [{ text: shuffle(words, rng).slice(0, 10).map(w => w.thai).join(' '), say: 'words' }]
  return [{ text: drill(lesson.chars, { rng }), say: 'keys' }]
}

// --- What to say before each key -------------------------------------------------------------------------

/**
 * A stretch of typing text and how "Say each key or word" reads it. Whoever builds the text decides, because
 * it can't be guessed from the letters: ฟหกด is key practice, กา is a word, and a sentence has no spaces.
 * - keys: each key's name as it comes up (ฟอ ฟัน, สะหระ อา, ไม้เอก); lone letters and drill groups.
 * - words: words separated by spaces; each word as it begins.
 * - sentence: words with no spaces between them; each word as it begins. `words` gives the breaks for
 *   sentences we write (checked by the Thai teacher); without it (the learner's own text) the browser's Thai
 *   word splitter finds them. A sentence also gets a button to hear it whole.
 */
export interface TypingPart {
  text: string
  say: 'keys' | 'words' | 'sentence'
  words?: readonly string[]
  /**
   * How much help this stretch gets (lessons and set practice; freestyle uses the chosen difficulty):
   * easy = the key marked and named; medium = the keyboard shown, the key marked only after a 2-second pause;
   * hard = on your own (no keyboard on a computer, help only after a mistake). Default easy.
   */
  help?: TypingHelp
  /** Say each key's name after it is typed correctly, as confirmation, instead of before it as a prompt. */
  sayAfter?: boolean
}

export type TypingHelp = 'easy' | 'medium' | 'hard'

export type TypingText = string | readonly TypingPart[]

/** What to say at one position: a key's spoken item, or a word (or sentence) to read. */
export type Say = { kind: 'key', item: string } | { kind: 'word', text: string }

export interface TypingPlan {
  text: string
  /** Per position (UTF-16 index, as TypingState.pos): what to say when it becomes the next to type. */
  say: (Say | null)[]
  /** Per position: the help it gets (null = the chosen difficulty), and whether its name comes after typing it. */
  help: (TypingHelp | null)[]
  sayAfter: boolean[]
  /** Sentence stretches, for "Hear the whole sentence". */
  sentences: { start: number, end: number, text: string }[]
}

/** Split Thai into words: the given breaks, else Intl.Segmenter, else spaces. */
export function thaiWords(text: string, given?: readonly string[]): string[] {
  if (given?.length) return [...given]
  const Seg = (Intl as { Segmenter?: typeof Intl.Segmenter }).Segmenter
  if (!Seg) return text.split(' ').filter(Boolean)
  return [...new Seg('th', { granularity: 'word' }).segment(text)].filter(s => s.isWordLike).map(s => s.segment)
}

/** Join parts with spaces and work out what to say at each position. A plain string is key practice. */
export function typingPlan(source: TypingText): TypingPlan {
  const parts: readonly TypingPart[] = typeof source === 'string' ? [{ text: source, say: 'keys' }] : source
  let text = ''
  const say: (Say | null)[] = []
  const help: (TypingHelp | null)[] = []
  const sayAfter: boolean[] = []
  const sentences: TypingPlan['sentences'] = []
  parts.filter(p => p.text).forEach((part, i) => {
    if (i > 0 && text.length) {
      // The space between two stretches belongs to the one before: its help changes once it's typed.
      text += ' '
      say.push(null)
      help.push(help.at(-1) ?? null)
      sayAfter.push(false)
    }
    help.push(...Array.from({ length: part.text.length }, () => part.help ?? null))
    sayAfter.push(...Array.from({ length: part.text.length }, () => !!part.sayAfter))
    const start = text.length
    const local: (Say | null)[] = Array.from({ length: part.text.length }, () => null)
    if (part.say === 'keys') {
      for (let j = 0; j < part.text.length; j++) {
        const item = itemForChar(part.text[j]!)
        local[j] = item ? { kind: 'key', item } : null
      }
    }
    else {
      // Find each word in order and say it where it begins.
      let from = 0
      for (const w of part.say === 'words' ? part.text.split(' ').filter(Boolean) : thaiWords(part.text, part.words)) {
        const at = part.text.indexOf(w, from)
        if (at < 0) continue
        local[at] = { kind: 'word', text: w }
        from = at + w.length
      }
      if (part.say === 'sentence') sentences.push({ start, end: start + part.text.length, text: part.text })
    }
    text += part.text
    say.push(...local)
  })
  return { text, say, help, sayAfter, sentences }
}

/** Keep only characters the Kedmanee layout can type, and single spaces. */
export function typeableText(raw: string): string {
  return [...raw.replace(/\s+/g, ' ').trim()].filter(c => keyForChar(c)).join('')
}
