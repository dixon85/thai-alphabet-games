// The Thai examples on lesson slides (concept lessons, Keyboard basics), by lesson and slide: language-neutral
// content, like the words and vowel examples, so it lives here and not in a translation file (Stage 5.3.3). Each
// example's note ("ends as k", "father") is English and stays in i18n: lessonSlides.<kind>.<item>[slide].notes.
// Every example has a voice clip (content/clips.ts).

export interface SlideExample {
  thai: string
  /** Paiboon+ */
  roman: string
}

/**
 * A "work one out" question on a slide (Stage 6.4): the learner picks an answer, sees whether it was right, and
 * hears the word. Not scored: the lesson's games that follow are. Options are answer keys with a label in i18n
 * (lessonSlides.answers: 'k', 'live', 'rising', 'yes'…); anything else (a romanisation) is shown as it is.
 * A hint under the word ("high, live") is English, so it sits in i18n: lessonSlides.<kind>.<item>[slide].hints.
 */
export interface SlideQuestion extends SlideExample {
  /** No romanisation: not a word, so nothing to hear ("ข + ◌๊"). */
  options: readonly string[]
  answer: string
}

/** 'concept/final_sounds' → one list per slide (empty for a slide with no examples). */
export const slideExamples: Readonly<Record<string, readonly (readonly SlideExample[])[]>> = {
  'concept/final_sounds': [
    [],
    [{ thai: 'มาก', roman: 'mâak' }, { thai: 'บาท', roman: 'bàat' }, { thai: 'ภาพ', roman: 'pâap' }],
    [{ thai: 'ดี', roman: 'dii' }, { thai: 'ขาด', roman: 'kàat' }],
    [{ thai: 'งาน', roman: 'ngaan' }, { thai: 'ยาม', roman: 'yaam' }, { thai: 'บุญ', roman: 'bun' }],
    [],
  ],
  'concept/live_dead': [
    [{ thai: 'มา', roman: 'maa' }, { thai: 'งาน', roman: 'ngaan' }],
    [{ thai: 'จะ', roman: 'jà' }, { thai: 'มาก', roman: 'mâak' }],
    [{ thai: 'ขา', roman: 'kǎa' }, { thai: 'ขาด', roman: 'kàat' }],
    [],
  ],
  'concept/tone_rules': [
    [{ thai: 'ตา', roman: 'dtaa' }, { thai: 'ดุ', roman: 'dù' }],
    [{ thai: 'ขา', roman: 'kǎa' }, { thai: 'ขาด', roman: 'kàat' }],
    [{ thai: 'คา', roman: 'kaa' }, { thai: 'นะ', roman: 'ná' }, { thai: 'มาก', roman: 'mâak' }],
    [],
    [],
  ],
  'concept/mai_ek': [
    [{ thai: 'ป่า', roman: 'bpàa' }],
    [{ thai: 'ป่า', roman: 'bpàa' }, { thai: 'ข่า', roman: 'kàa' }],
    [{ thai: 'แม่', roman: 'mɛ̂ɛ' }, { thai: 'ค่า', roman: 'kâa' }],
    [{ thai: 'ปา', roman: 'bpaa' }, { thai: 'ป่า', roman: 'bpàa' }, { thai: 'คา', roman: 'kaa' }, { thai: 'ค่า', roman: 'kâa' }],
    [],
  ],
  'concept/mai_tho': [
    [{ thai: 'บ้าน', roman: 'bâan' }],
    [{ thai: 'บ้าน', roman: 'bâan' }, { thai: 'ข้าว', roman: 'kâao' }],
    [{ thai: 'ม้า', roman: 'máa' }, { thai: 'ช้าง', roman: 'cháang' }],
    [],
    [],
    [],
  ],
  'concept/rare_marks': [
    [{ thai: 'โต๊ะ', roman: 'dtó' }, { thai: 'จ๊ะ', roman: 'já' }],
    [{ thai: 'จ๋า', roman: 'jǎa' }, { thai: 'เก๋', roman: 'gěe' }],
    [],
    [],
  ],
  'concept/leading_h': [
    [],
    [{ thai: 'หมา', roman: 'mǎa' }, { thai: 'หนู', roman: 'nǔu' }],
    [{ thai: 'มา', roman: 'maa' }, { thai: 'หมา', roman: 'mǎa' }, { thai: 'นา', roman: 'naa' }, { thai: 'หนา', roman: 'nǎa' }, { thai: 'หน้า', roman: 'nâa' }],
    [{ thai: 'อย่า', roman: 'yàa' }, { thai: 'อยู่', roman: 'yùu' }, { thai: 'อย่าง', roman: 'yàang' }, { thai: 'อยาก', roman: 'yàak' }],
    [],
  ],
  'concept/hidden_vowels': [
    [{ thai: 'คน', roman: 'kon' }, { thai: 'ลม', roman: 'lom' }, { thai: 'ฝน', roman: 'fǒn' }],
    [{ thai: 'สนุก', roman: 'sà-nùk' }, { thai: 'สบาย', roman: 'sà-baai' }],
    [{ thai: 'ปลา', roman: 'bplaa' }, { thai: 'ครู', roman: 'kruu' }, { thai: 'กลาง', roman: 'glaang' }],
    [],
  ],
}

const TONES = ['mid', 'low', 'falling', 'high', 'rising'] as const

/** "Work one out" questions, by lesson and slide index. */
export const slideQuestions: Readonly<Record<string, Readonly<Record<number, readonly SlideQuestion[]>>>> = {
  'concept/final_sounds': {
    4: [
      { thai: 'จาก', roman: 'jàak', options: ['k', 't', 'p'], answer: 'k' },
      { thai: 'ขาด', roman: 'kàat', options: ['k', 't', 'p'], answer: 't' },
      { thai: 'ดาบ', roman: 'dàap', options: ['k', 't', 'p'], answer: 'p' },
    ],
  },
  'concept/live_dead': {
    3: [
      { thai: 'ดี', roman: 'dii', options: ['live', 'dead'], answer: 'live' },
      { thai: 'ดุ', roman: 'dù', options: ['live', 'dead'], answer: 'dead' },
      { thai: 'กิน', roman: 'gin', options: ['live', 'dead'], answer: 'live' },
      { thai: 'จาก', roman: 'jàak', options: ['live', 'dead'], answer: 'dead' },
    ],
  },
  'concept/tone_rules': {
    4: [
      { thai: 'ถุง', roman: 'tǔng', options: TONES, answer: 'rising' },
      { thai: 'ดาบ', roman: 'dàap', options: TONES, answer: 'low' },
      { thai: 'ภาพ', roman: 'pâap', options: TONES, answer: 'falling' },
    ],
  },
  'concept/mai_ek': {
    4: [
      { thai: 'ต่าง', roman: 'dtàang', options: TONES, answer: 'low' },
      { thai: 'ผ่าน', roman: 'pàan', options: TONES, answer: 'low' },
      { thai: 'ช่าง', roman: 'châang', options: TONES, answer: 'falling' },
    ],
  },
  'concept/mai_tho': {
    3: [
      { thai: 'คา', roman: 'kaa', options: TONES, answer: 'mid' },
      { thai: 'ข่า', roman: 'kàa', options: TONES, answer: 'low' },
      { thai: 'ค่า', roman: 'kâa', options: TONES, answer: 'falling' },
      { thai: 'ค้า', roman: 'káa', options: TONES, answer: 'high' },
      { thai: 'ขา', roman: 'kǎa', options: TONES, answer: 'rising' },
    ],
    5: [
      { thai: 'ป้า', roman: 'bpâa', options: TONES, answer: 'falling' },
      { thai: 'น้า', roman: 'náa', options: TONES, answer: 'high' },
      { thai: 'ร้าน', roman: 'ráan', options: TONES, answer: 'high' },
    ],
  },
  'concept/rare_marks': {
    3: [
      { thai: 'ป๊า', roman: 'bpáa', options: TONES, answer: 'high' },
      { thai: 'ข + ◌๊', roman: '', options: ['yes', 'no'], answer: 'no' },
    ],
  },
  'concept/leading_h': {
    4: [
      { thai: 'หมู', roman: 'mǔu', options: TONES, answer: 'rising' },
      { thai: 'หลาย', roman: 'lǎai', options: TONES, answer: 'rising' },
      { thai: 'หญิง', roman: 'yǐng', options: TONES, answer: 'rising' },
    ],
  },
  'concept/hidden_vowels': {
    3: [
      { thai: 'ลม', roman: 'lom', options: ['lom', 'lam', 'lim'], answer: 'lom' },
      { thai: 'ฝน', roman: 'fǒn', options: ['fǒn', 'fon', 'fǎn'], answer: 'fǒn' },
      { thai: 'สนุก', roman: 'sà-nùk', options: ['sà-nùk', 'snùk', 'sǒn-ùk'], answer: 'sà-nùk' },
    ],
  },
}
