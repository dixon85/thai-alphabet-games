import { keyNameByChar, keyNameById } from './keyNames'
import { letterByChar, letterById } from './letters'
import { vowelById } from './vowels'

/**
 * Item ids with a native-speaker recording at /audio/<id>.mp3.
 * Empty until the recordings are made; add each id as its file lands in public/audio.
 * Until then the device's Thai voice is used, and some letter names will sound wrong.
 */
export const recordedItems: ReadonlySet<string> = new Set<string>([])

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
 * Text the voice reads for an item: 'กอ ไก่' for a letter, 'สะหระ อา' for a vowel (spelt for speech,
 * not display), 'ไม้เอก' for a mark. The AI recordings are generated from the same text.
 */
export function spokenText(itemId: string): string | undefined {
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
