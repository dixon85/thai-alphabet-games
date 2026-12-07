import type { ConsonantClass } from '#shared/types/content'

/**
 * The two chants Thai children use to remember the mid and high classes. Each word starts with one letter
 * of the class; letters without a word of their own share a word with a same-sound letter (ฐ → ถุง).
 * Low class has no chant: it is every other letter.
 *
 * To check with the Thai teacher: the bracketed เฎ็ก ฏาย in the mid chant, and teaching ฃ ฐ ศ ษ through
 * the same-sound words ข้าว ถุง สาร.
 */
export interface ChantWord {
  thai: string
  /** Paiboon+ reading. */
  roman: string
  /** Letters this word stands for; the first is the word's own initial. */
  letters: string[]
  /** Printed in brackets: the optional part of the chant. */
  optional?: boolean
}

export const chants: Partial<Record<ConsonantClass, ChantWord[]>> = {
  mid: [
    { thai: 'ไก่', roman: 'gài', letters: ['ก'] },
    { thai: 'จิก', roman: 'jìk', letters: ['จ'] },
    { thai: 'เด็ก', roman: 'dèk', letters: ['ด'] },
    { thai: 'ตาย', roman: 'dtaai', letters: ['ต'] },
    { thai: 'เฎ็ก', roman: 'dèk', letters: ['ฎ'], optional: true },
    { thai: 'ฏาย', roman: 'dtaai', letters: ['ฏ'], optional: true },
    { thai: 'บน', roman: 'bon', letters: ['บ'] },
    { thai: 'ปาก', roman: 'bpàak', letters: ['ป'] },
    { thai: 'โอ่ง', roman: 'òong', letters: ['อ'] },
  ],
  high: [
    { thai: 'ผี', roman: 'pǐi', letters: ['ผ'] },
    { thai: 'ฝาก', roman: 'fàak', letters: ['ฝ'] },
    { thai: 'ถุง', roman: 'tǔng', letters: ['ถ', 'ฐ'] },
    { thai: 'ข้าว', roman: 'kâao', letters: ['ข', 'ฃ'] },
    { thai: 'สาร', roman: 'sǎan', letters: ['ส', 'ศ', 'ษ'] },
    { thai: 'ให้', roman: 'hâi', letters: ['ห'] },
    { thai: 'ฉัน', roman: 'chǎn', letters: ['ฉ'] },
  ],
}

/** The chant as one line of text, for speaking. */
export function chantText(cls: ConsonantClass): string {
  return (chants[cls] ?? []).map(w => w.thai).join(' ')
}

/** The chant's Paiboon+ reading, optional words in brackets. */
export function chantRoman(cls: ConsonantClass): string {
  const words = chants[cls] ?? []
  return words.map((w, i) => `${w.optional && !words[i - 1]?.optional ? '(' : ''}${w.roman}${w.optional && !words[i + 1]?.optional ? ')' : ''}`).join(' ')
}

/** The word that stands for `char`, and the letter it shares a sound with when that word isn't its own. */
export function chantWordFor(char: string, cls: ConsonantClass): { index: number, soundsLike?: string } | null {
  const words = chants[cls] ?? []
  const index = words.findIndex(w => w.letters.includes(char))
  if (index < 0) return null
  const own = words[index]!.letters[0]!
  return { index, soundsLike: own === char ? undefined : own }
}
