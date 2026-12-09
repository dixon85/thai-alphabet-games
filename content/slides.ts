// The Thai examples on lesson slides (concept lessons, Keyboard basics), by lesson and slide: language-neutral
// content, like the words and vowel examples, so it lives here and not in a translation file (Stage 5.3.3). Each
// example's note ("ends as k", "father") is English and stays in i18n: lessonSlides.<kind>.<item>[slide].notes.
// Every example has a voice clip (content/clips.ts).

export interface SlideExample {
  thai: string
  /** Paiboon+ */
  roman: string
}

/** 'concept/final_sounds' → one list per slide (empty for a slide with no examples). */
export const slideExamples: Readonly<Record<string, readonly (readonly SlideExample[])[]>> = {
  'concept/final_sounds': [
    [],
    [{ thai: 'มาก', roman: 'mâak' }, { thai: 'บาท', roman: 'bàat' }, { thai: 'ภาพ', roman: 'pâap' }],
    [{ thai: 'งาน', roman: 'ngaan' }, { thai: 'ลม', roman: 'lom' }, { thai: 'อาหาร', roman: 'aa-hǎan' }],
  ],
  'concept/live_dead': [
    [{ thai: 'มา', roman: 'maa' }, { thai: 'งาน', roman: 'ngaan' }],
    [{ thai: 'จะ', roman: 'jà' }, { thai: 'มาก', roman: 'mâak' }],
    [{ thai: 'กา', roman: 'gaa' }, { thai: 'ขา', roman: 'kǎa' }, { thai: 'รัก', roman: 'rák' }],
  ],
  'concept/mai_ek': [
    [{ thai: 'ไก่', roman: 'gài' }],
    [{ thai: 'ไก่', roman: 'gài' }, { thai: 'ข่า', roman: 'kàa' }],
    [{ thai: 'พ่อ', roman: 'pɔ̂ɔ' }, { thai: 'แม่', roman: 'mɛ̂ɛ' }],
  ],
  'concept/mai_tho': [
    [{ thai: 'บ้าน', roman: 'bâan' }],
    [{ thai: 'บ้าน', roman: 'bâan' }, { thai: 'ข้าว', roman: 'kâao' }],
    [{ thai: 'ม้า', roman: 'máa' }, { thai: 'น้ำ', roman: 'náam' }],
  ],
  'concept/mai_tri': [
    [{ thai: 'โต๊ะ', roman: 'dtó' }, { thai: 'ก๊อก', roman: 'gɔ́k' }],
  ],
  'concept/mai_chattawa': [
    [{ thai: 'จ๋า', roman: 'jǎa' }, { thai: 'ตั๋ว', roman: 'dtǔa' }],
  ],
  'concept/leading_h': [
    [{ thai: 'หนู', roman: 'nǔu' }, { thai: 'หมา', roman: 'mǎa' }],
    [{ thai: 'หลาย', roman: 'lǎai' }, { thai: 'หญิง', roman: 'yǐng' }],
    [{ thai: 'อยู่', roman: 'yùu' }, { thai: 'อย่า', roman: 'yàa' }],
  ],
}
