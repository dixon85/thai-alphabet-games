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
}
export const recordedClips: RecordedClips = recorded

/** Item ids with a clip at /audio/<id>.mp3. Items without one use the device's Thai voice. */
export const recordedItems: ReadonlySet<string> = new Set(Object.keys(recordedClips.clips))

/**
 * "Sara" respelled for speech. สระ has two readings: sà-rà (vowel) and sà (pool, as in สระน้ำ), and
 * voices pick the commoner sà, so vowel names came out as "sà aa". สะหระ can only be read sà-rà (both
 * low tone, as in the vowel name). The space keeps the vowel apart: joined, สะหระอา could be cut as
 * สะห + ระอา ("fed up").
 */
const SARA = 'สะหระ'

/**
 * Full names where the short one is ambiguous: ใ and ไ are both "sara ai", so their names say which
 * (ไม้ม้วน "rolled", ไม้มลาย "unrolled").
 */
const vowelNames: Readonly<Record<string, string>> = {
  sara_ai_maimuan: `${SARA} ใอ ไม้ม้วน`,
  sara_ai_maimalai: `${SARA} ไอ ไม้มลาย`,
}

/**
 * Respellings for single items whose spoken text a voice misreads, found by the clip review (Stage 5.2): item id
 * → the text to read instead. They apply to the recordings and to device voices alike. Each needs a comment
 * saying what the voice did wrong and why the respelling fixes it.
 */
const respellings: Readonly<Record<string, string>> = {}

/**
 * Text the voice reads for an item: 'กอ ไก่' for a letter, 'สะหระ อา' for a vowel (spelt for speech,
 * not display), 'ไม้เอก' for a mark. The AI recordings are generated from the same text.
 */
export function spokenText(itemId: string): string | undefined {
  const respelt = respellings[itemId]
  if (respelt) return respelt
  const letter = letterById.get(itemId)
  if (letter) return `${letter.char}อ ${letter.pictureWord}`
  const vowel = vowelById.get(itemId)
  if (vowel) return vowelNames[vowel.id] ?? (vowel.position.length ? `${SARA} ${vowel.form}` : vowel.form)
  return keyNameById.get(itemId)?.thai
}

/** The spoken item for a typed character: its letter, its vowel, or its mark's name. Space and punctuation: none. */
export function itemForChar(char: string): string | undefined {
  return letterByChar.get(char)?.id ?? keyNameByChar.get(char)?.id
}

/**
 * Every item that gets a recording (Stage 5.2): each letter name, vowel name and key name. Words, syllables and
 * sentences keep device voices until native-speaker recordings exist.
 */
export function recordableItems(): string[] {
  const ids = [
    ...letters.map(l => l.id),
    ...vowels.map(v => v.id),
    ...keyNames.filter(k => k.thai).map(k => k.id),
  ]
  return [...new Set(ids)]
}

/** How the clip review page shows an item: the written form, its romanised or English name, and the text read. */
export interface SpokenItemInfo {
  id: string
  kind: 'letter' | 'vowel' | 'key'
  written: string
  name: string
  text: string
}

/** Thai marks that sit on a consonant: shown on a dotted circle, as on the keyboard. */
const COMBINING = /^[\u0E31\u0E34-\u0E3A\u0E47-\u0E4E]$/u

export function spokenItemInfo(itemId: string): SpokenItemInfo | undefined {
  const text = spokenText(itemId)
  if (!text) return undefined
  const letter = letterById.get(itemId)
  if (letter) return { id: itemId, kind: 'letter', written: letter.char, name: letter.nameRoman, text }
  const vowel = vowelById.get(itemId)
  if (vowel) return { id: itemId, kind: 'vowel', written: vowel.form, name: vowel.roman, text }
  const key = keyNameById.get(itemId)
  if (key) return { id: itemId, kind: 'key', written: COMBINING.test(key.char) ? `◌${key.char}` : key.char, name: key.english, text }
  return undefined
}
