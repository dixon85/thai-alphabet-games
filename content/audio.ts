import { keyNameByChar, keyNameById, keyNames } from './keyNames'
import { letterByChar, letterById, letters } from './letters'
import recorded from './recorded.json'
import { vowelById, vowels } from './vowels'

/**
 * The clips in public/audio, as written by `pnpm voices generate` (scripts/voices): the voice that made them
 * and, per item id, a hash of that voice and the text it read, so changed text is regenerated and the review
 * page shows a regenerated clip as unchecked. A native speaker's recordings will later replace the files.
 */
export interface RecordedClips {
  /** Google Cloud voice name, e.g. 'th-TH-Chirp3-HD-Kore'; null before any clip is generated. */
  voice: string | null
  clips: Record<string, string>
  /**
   * Every clip starts with the voice (leading silence trimmed, Stage 5.3.5): the trim method's version, set by
   * `pnpm voices trim` and kept by `generate`, which trims what it makes. Missing: some clips aren't trimmed.
   */
  trimmed?: number
}
export const recordedClips: RecordedClips = recorded

/** Item ids with a clip at /audio/<id>.mp3. Items without one use the device's Thai voice. */
export const recordedItems: ReadonlySet<string> = new Set(Object.keys(recordedClips.clips))

/** Sound-only items: 'sound-ko_kai' is ก said as กอ, without ไก่. */
export const SOUND_PREFIX = 'sound-'

/** Who reads the text: the device's own Thai voice, or the AI voice that makes the clips (scripts/voices). */
export type SpeechTarget = 'device' | 'recording'

/**
 * How "sara" is written for each reader. สระ has two readings: sà-rà (vowel) and sà (pool, as in สระน้ำ).
 * - Device voices pick the commoner sà, so vowel names came out as "sà aa" (Stage 4.3.1). They get the
 *   dictionary's respelling สะหระ, which they read sà-rà; the space keeps the vowel apart (joined, สะหระอา
 *   could be cut as สะห + ระอา, "fed up").
 * - The Chirp 3 HD voices read สะหระ letter by letter, "sà-hà-rà": they don't apply the leading-ห rule
 *   (found in the Stage 5.2 audition). They get the name as Thai teaching material writes it, joined to the
 *   vowel (สระอา), the form they are most likely to have learned as a whole.
 */
const SARA: Readonly<Record<SpeechTarget, (form: string) => string>> = {
  device: form => `สะหระ ${form}`,
  recording: form => `สระ${form}`,
}

/**
 * Full names where the short one is ambiguous: ใ and ไ are both "sara ai", so their names say which
 * (ไม้ม้วน "rolled", ไม้มลาย "unrolled").
 */
const vowelNameSuffix: Readonly<Record<string, string>> = {
  sara_ai_maimuan: ' ไม้ม้วน',
  sara_ai_maimalai: ' ไม้มลาย',
}

/**
 * Respellings for single items whose spoken text the AI voice misreads, found by the clip review (Stage 5.2):
 * item id → the text the recording reads instead. Device voices keep the normal text. Each needs a comment
 * saying what the voice did wrong and why the respelling fixes it.
 */
const respellings: Readonly<Record<string, string>> = {}

/**
 * Text a voice reads for an item: 'กอ ไก่' for a letter, a vowel's name ('สะหระ อา' on the device, 'สระอา'
 * for the recordings: SARA, above), 'ไม้เอก' for a mark. Spelt for speech, not display.
 */
export function spokenText(itemId: string, target: SpeechTarget = 'device'): string | undefined {
  const respelt = target === 'recording' ? respellings[itemId] : undefined
  if (respelt) return respelt
  const letter = letterById.get(itemId)
  if (letter) return `${letter.char}อ ${letter.pictureWord}`
  // A consonant's sound only: กอ (gɔɔ), without the picture word (Typing Dojo, the Listening Quiz's hard levels).
  const sounded = itemId.startsWith(SOUND_PREFIX) ? letterById.get(itemId.slice(SOUND_PREFIX.length)) : undefined
  if (sounded) return `${sounded.char}อ`
  const vowel = vowelById.get(itemId)
  if (vowel) return vowel.position.length ? SARA[target](vowel.form) + (vowelNameSuffix[vowel.id] ?? '') : vowel.form
  return keyNameById.get(itemId)?.thai
}

/** The spoken item for a typed character: its letter, its vowel, or its mark's name. Space and punctuation: none. */
export function itemForChar(char: string): string | undefined {
  return letterByChar.get(char)?.id ?? keyNameByChar.get(char)?.id
}

/**
 * Every item that gets a recording (Stage 5.2): each letter name and letter sound (5.3.2), vowel name and key name. Words, syllables and
 * sentences keep device voices until native-speaker recordings exist.
 */
export function recordableItems(): string[] {
  const ids = [
    ...letters.map(l => l.id),
    ...letters.map(l => `${SOUND_PREFIX}${l.id}`),
    ...vowels.map(v => v.id),
    ...keyNames.filter(k => k.thai).map(k => k.id),
  ]
  return [...new Set(ids)]
}

/** How the clip review page shows an item: the written form, its romanised or English name, and the text its clip reads. */
export interface SpokenItemInfo {
  id: string
  kind: 'letter' | 'sound' | 'vowel' | 'key'
  written: string
  name: string
  text: string
}

/** Thai marks that sit on a consonant: shown on a dotted circle, as on the keyboard. */
const COMBINING = /^[\u0E31\u0E34-\u0E3A\u0E47-\u0E4E]$/u

export function spokenItemInfo(itemId: string): SpokenItemInfo | undefined {
  const text = spokenText(itemId, 'recording')
  if (!text) return undefined
  const letter = letterById.get(itemId)
  if (letter) return { id: itemId, kind: 'letter', written: letter.char, name: letter.nameRoman, text }
  const sounded = itemId.startsWith(SOUND_PREFIX) ? letterById.get(itemId.slice(SOUND_PREFIX.length)) : undefined
  // The romanised name's first syllable is the sound: gɔɔ from gɔɔ gài.
  if (sounded) return { id: itemId, kind: 'sound', written: sounded.char, name: sounded.nameRoman.split(' ')[0]!, text }
  const vowel = vowelById.get(itemId)
  if (vowel) return { id: itemId, kind: 'vowel', written: vowel.form, name: vowel.roman, text }
  const key = keyNameById.get(itemId)
  if (key) return { id: itemId, kind: 'key', written: COMBINING.test(key.char) ? `◌${key.char}` : key.char, name: key.english, text }
  return undefined
}
