import { letterById } from '#content/letters'
import { syllables } from '#content/syllables'
import { vowelById } from '#content/vowels'

const syllableById = new Map(syllables.map(s => [s.id, s]))

/** Thai and romanised text for any practised item (letter, vowel or tone syllable), for result lists. */
export function itemLabel(id: string): { thai: string, roman: string } {
  const letter = letterById.get(id)
  if (letter) return { thai: letter.char, roman: letter.nameRoman }
  const vowel = vowelById.get(id)
  if (vowel) return { thai: vowel.form, roman: vowel.roman }
  const syllable = syllableById.get(id)
  if (syllable) return { thai: syllable.thai, roman: syllable.roman }
  return { thai: '', roman: id }
}
