// Spoken names for the characters on a Thai keyboard that aren't consonants, so Typing Dojo can say whichever
// key comes next. Consonants use their letter (กอ ไก่); signs that are a whole vowel use that vowel (สะหระ อา), so
// they sound the same as in the Vowel Explorer and pick up its recording when there is one. Everything else
// gets its own spoken item (id `key-…`, recording at /audio/key-….mp3 when made).
// Thai teacher to check: some have common alternatives (ไม้ทัณฑฆาต for ์, for example).

export interface KeyName {
  /** The character as typed. */
  char: string
  /** The spoken item: a vowel id ('sara_aa') or a key id ('key-mai-ek'). */
  id: string
  /** What the device voice reads, for key ids (vowels use their own spoken form). */
  thai?: string
  /** English, for reference. */
  english: string
}

export const keyNames: readonly KeyName[] = [
  // Signs that are a whole vowel on their own.
  { char: 'ะ', id: 'sara_a', english: 'sara a' },
  { char: 'า', id: 'sara_aa', english: 'sara aa' },
  { char: 'ิ', id: 'sara_i', english: 'sara i' },
  { char: 'ี', id: 'sara_ii', english: 'sara ii' },
  { char: 'ึ', id: 'sara_ue', english: 'sara ue' },
  { char: 'ื', id: 'sara_uue', english: 'sara uue' },
  { char: 'ุ', id: 'sara_u', english: 'sara u' },
  { char: 'ู', id: 'sara_uu', english: 'sara uu' },
  { char: 'เ', id: 'sara_ee', english: 'sara ee' },
  { char: 'แ', id: 'sara_aae', english: 'sara aae' },
  { char: 'โ', id: 'sara_oo', english: 'sara oo' },
  { char: 'ใ', id: 'sara_ai_maimuan', english: 'sara ai mai muan' },
  { char: 'ไ', id: 'sara_ai_maimalai', english: 'sara ai mai malai' },
  { char: 'ำ', id: 'sara_am', english: 'sara am' },
  { char: 'ฤ', id: 'ru', english: 'rue' },
  // Vowel parts with names of their own.
  { char: 'ั', id: 'key-mai-han-akat', thai: 'ไม้หันอากาศ', english: 'mai han-akat' },
  { char: '็', id: 'key-mai-tai-khu', thai: 'ไม้ไต่คู้', english: 'mai tai-khu' },
  { char: 'ฦ', id: 'key-lue', thai: 'ลือ', english: 'lue (obsolete)' },
  { char: 'ๅ', id: 'key-lak-khang', thai: 'ลากข้าง', english: 'lak khang' },
  // Tone marks.
  { char: '่', id: 'key-mai-ek', thai: 'ไม้เอก', english: 'mai ek' },
  { char: '้', id: 'key-mai-tho', thai: 'ไม้โท', english: 'mai tho' },
  { char: '๊', id: 'key-mai-tri', thai: 'ไม้ตรี', english: 'mai tri' },
  { char: '๋', id: 'key-mai-chattawa', thai: 'ไม้จัตวา', english: 'mai chattawa' },
  // Other marks and symbols.
  { char: '์', id: 'key-karan', thai: 'การันต์', english: 'karan (silent letter mark)' },
  { char: 'ํ', id: 'key-nikkhahit', thai: 'นิคหิต', english: 'nikkhahit' },
  { char: 'ฺ', id: 'key-phinthu', thai: 'พินทุ', english: 'phinthu' },
  { char: 'ๆ', id: 'key-mai-yamok', thai: 'ไม้ยมก', english: 'mai yamok (repeat)' },
  { char: 'ฯ', id: 'key-paiyan-noi', thai: 'ไปยาลน้อย', english: 'paiyan noi (abbreviation)' },
  { char: '฿', id: 'key-baht', thai: 'บาท', english: 'baht' },
  // The space bar (Stage 5.3.3): เว้นวรรค, "leave a space", what Thai calls the gap between words and phrases.
  // Typing Dojo says it only in Guided help and Keyboard basics, or when the learner pauses on it; elsewhere a
  // space every few keys would drown out the letters. Thai friend to confirm the word.
  { char: ' ', id: 'key-space', thai: 'เว้นวรรค', english: 'space' },
  // Thai digits.
  { char: '๐', id: 'key-digit-0', thai: 'ศูนย์', english: 'zero' },
  { char: '๑', id: 'key-digit-1', thai: 'หนึ่ง', english: 'one' },
  { char: '๒', id: 'key-digit-2', thai: 'สอง', english: 'two' },
  { char: '๓', id: 'key-digit-3', thai: 'สาม', english: 'three' },
  { char: '๔', id: 'key-digit-4', thai: 'สี่', english: 'four' },
  { char: '๕', id: 'key-digit-5', thai: 'ห้า', english: 'five' },
  { char: '๖', id: 'key-digit-6', thai: 'หก', english: 'six' },
  { char: '๗', id: 'key-digit-7', thai: 'เจ็ด', english: 'seven' },
  { char: '๘', id: 'key-digit-8', thai: 'แปด', english: 'eight' },
  { char: '๙', id: 'key-digit-9', thai: 'เก้า', english: 'nine' },
]

export const keyNameByChar: ReadonlyMap<string, KeyName> = new Map(keyNames.map(k => [k.char, k]))
export const keyNameById: ReadonlyMap<string, KeyName> = new Map(keyNames.filter(k => k.thai).map(k => [k.id, k]))
