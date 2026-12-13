// The Thai on the introduction's six screens (Stage 6.4: How Thai writing works). Language-neutral content, like
// the slide examples; the English (titles, meanings, tone descriptions) is in i18n: intro.*. Every word and
// syllable here has a voice clip (content/clips.ts).

import type { Tone } from '#shared/types/content'

/** Screen 1: tap to hear three letter names. Screen 2: the two k letters. Screen 5: the class pair. */
export const introNameLetters = ['ko_kai', 'ngo_ngu', 'mo_ma'] as const
export const introSoundAlikes = ['kho_khai', 'kho_khwai'] as const
export const introSoundAlikeAnswer = 'kho_khwai'

/** Screen 3: vowels placed on ก, and the syllable each makes. */
export const introVowels: readonly { mark: string, syllable: string, roman: string }[] = [
  { mark: 'า', syllable: 'กา', roman: 'gaa' },
  { mark: 'เ', syllable: 'เก', roman: 'gee' },
  { mark: 'ี', syllable: 'กี', roman: 'gii' },
  { mark: 'ุ', syllable: 'กุ', roman: 'gù' },
]

/** Screen 4: one syllable, kaa, with each of the five tones. Meanings: intro.tones.meaning.<tone>. */
export const introTones: readonly { thai: string, roman: string, tone: Tone }[] = [
  { thai: 'คา', roman: 'kaa', tone: 'mid' },
  { thai: 'ข่า', roman: 'kàa', tone: 'low' },
  { thai: 'ค่า', roman: 'kâa', tone: 'falling' },
  { thai: 'ค้า', roman: 'káa', tone: 'high' },
  { thai: 'ขา', roman: 'kǎa', tone: 'rising' },
]

/** Screen 5: same sounds, different class. */
export const introClassPair: readonly { thai: string, roman: string, letterId: string }[] = [
  { thai: 'ขา', roman: 'kǎa', letterId: 'kho_khai' },
  { thai: 'คา', roman: 'kaa', letterId: 'kho_khwai' },
]

/** Screen 6: a phrase written without spaces, as its character clusters, and the words it splits into. */
export const introSplit = {
  clusters: ['ไ', 'ป', 'กิ', 'น', 'ข้', 'า', 'ว'],
  /** Cluster indexes where a new word starts. */
  breaks: [2, 4],
  words: [
    { thai: 'ไป', roman: 'bpai' },
    { thai: 'กิน', roman: 'gin' },
    { thai: 'ข้าว', roman: 'kâao' },
  ],
} as const

/** Every word and syllable the introduction says (for the voice clips). */
export const introPhrases: readonly { thai: string, roman: string }[] = [
  ...introVowels.map(v => ({ thai: v.syllable, roman: v.roman })),
  ...introTones.map(({ thai, roman }) => ({ thai, roman })),
  ...introSplit.words,
]
