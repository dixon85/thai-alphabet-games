// The parts of the voice-clip script that don't touch the network or the disk, so they can be unit-tested.
import { createHash } from 'node:crypto'
import type { RecordedClips } from '../../content/recordedClips'
import type { AuditionManifest } from '../../shared/types/voices'

export type { AuditionManifest }

/** Google Cloud's Thai voices for clips: Chirp 3 HD only (decided December 2026), female only. */
export const LANGUAGE = 'th-TH'
export const VOICE_FAMILY = 'Chirp3-HD'

/**
 * The names tried in the audition: the ones device voices got wrong (ด ฉ ผ ฝ spelled out, Stage 4.3), long
 * or rare names, vowel names with the สะหระ respelling, and a few mark names.
 */
export const AUDITION_IDS: readonly string[] = [
  'do_dek', 'cho_ching', 'pho_phueng', 'fo_fa', 'tho_montho', 'tho_phuthao', 'lo_chula', 'o_ang',
  'sara_aa', 'sara_ue', 'sara_am', 'sara_ai_maimuan', 'key-mai-ek', 'key-karan',
]

/** The trim method (scripts/voices/audio.ts). Raise it if the method changes, so `pnpm voices trim` runs again. */
export const TRIM_VERSION = 1

export interface Clip {
  id: string
  text: string
}

export interface VoiceInfo {
  name: string
  languageCodes: string[]
  ssmlGender: string
}

/** 'th-TH-Chirp3-HD-Kore' from 'Kore'; a full name is kept as it is. */
export function fullVoiceName(voice: string): string {
  return voice.includes('-') ? voice : `${LANGUAGE}-${VOICE_FAMILY}-${voice}`
}

/** 'Kore' from 'th-TH-Chirp3-HD-Kore'. */
export function shortVoiceName(voice: string): string {
  return voice.split('-').at(-1) ?? voice
}

/** The female Thai Chirp 3 HD voices in a voices.list answer, sorted by name. */
export function auditionVoices(voices: readonly VoiceInfo[]): string[] {
  return voices
    .filter(v => v.languageCodes.includes(LANGUAGE) && v.name.includes(`-${VOICE_FAMILY}-`) && v.ssmlGender === 'FEMALE')
    .map(v => v.name)
    .sort()
}

/** Changes when the voice or the text changes, and only then. */
export function clipHash(voice: string, text: string): string {
  return createHash('sha256').update(`${voice}\n${text}`).digest('hex').slice(0, 12)
}

export interface GeneratePlan {
  /** Clips to (re)generate. */
  generate: Clip[]
  /** Clips whose file already matches the voice and text. */
  unchanged: string[]
  /** Recorded ids that are no longer spoken items: their files are deleted. */
  remove: string[]
}

export interface PlanOptions {
  /** Regenerate these ids even if unchanged (after a respelling, or to get a fresh take). */
  only?: readonly string[]
  /** Regenerate everything. */
  force?: boolean
  /** Ids whose file is missing from public/audio. */
  missing?: ReadonlySet<string>
}

/**
 * Which clips to generate. A clip is regenerated when its text or the voice changed, its file is missing, it is
 * named in `only`, or `force` is set. With `only`, nothing else is generated.
 */
export function planGeneration(items: readonly Clip[], recorded: RecordedClips, voice: string, options: PlanOptions = {}): GeneratePlan {
  const only = options.only ? new Set(options.only) : null
  const generate: Clip[] = []
  const unchanged: string[] = []
  for (const item of items) {
    const current = recorded.clips[item.id] === clipHash(voice, item.text) && !options.missing?.has(item.id)
    if (only ? only.has(item.id) : options.force || !current) generate.push(item)
    else unchanged.push(item.id)
  }
  const known = new Set(items.map(i => i.id))
  const remove = Object.keys(recorded.clips).filter(id => !known.has(id)).sort()
  return { generate, unchanged, remove }
}

/** Ids in `only` that aren't spoken items, so a typo is reported instead of silently doing nothing. */
export function unknownIds(only: readonly string[], items: readonly Clip[]): string[] {
  const known = new Set(items.map(i => i.id))
  return only.filter(id => !known.has(id))
}

/**
 * The new recorded.json after a run: the voice, and a hash for every clip that now exists, sorted by id so the
 * file's diff shows exactly which clips changed. A voice change starts from nothing, so no clip from the old
 * voice is kept unless it was regenerated. Made clips are trimmed, so all are when the kept ones already were
 * (or none were kept).
 */
export function nextRecorded(previous: RecordedClips, voice: string, made: readonly Clip[], removed: readonly string[]): RecordedClips {
  const gone = new Set(removed)
  const kept = previous.voice === voice ? Object.entries(previous.clips).filter(([id]) => !gone.has(id)) : []
  const madeIds = new Set(made.map(c => c.id))
  const untrimmedKept = kept.some(([id]) => !madeIds.has(id)) && previous.trimmed !== TRIM_VERSION
  const clips = new Map([...kept, ...made.map(clip => [clip.id, clipHash(voice, clip.text)] as const)])
  const next: RecordedClips = { voice, clips: Object.fromEntries([...clips].sort(([a], [b]) => a.localeCompare(b))) }
  if (!untrimmedKept) next.trimmed = TRIM_VERSION
  return next
}
