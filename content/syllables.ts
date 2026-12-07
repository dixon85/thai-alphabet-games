import type { FinalGroup, Tone, ToneMark, ToneRuleLevel, VowelLength } from '#shared/types/content'

// Syllables for the Tone Calculator. Each lists the facts a learner works through, plus the tone they give.
// A unit test checks every `tone` against the tone rules, so a data mistake fails the build.
// Level 1 = unmarked syllables, 2 adds mai ek and mai tho, 3 adds mai tri, mai chattawa and a leading ห or อ.
// Meanings live in i18n: content.syllable.<id>

export interface Syllable {
  id: string
  thai: string
  /** Paiboon+ */
  roman: string
  /** The initial consonant (after any leading ห or อ). */
  letterId: string
  leading: 'ห' | 'อ' | null
  length: VowelLength
  final: FinalGroup
  mark: ToneMark
  tone: Tone
  level: Exclude<ToneRuleLevel, 0>
}

type Row = [id: string, thai: string, roman: string, letterId: string, leading: Syllable['leading'], length: VowelLength, final: FinalGroup, mark: ToneMark, tone: Tone, level: 1 | 2 | 3]

const rows: Row[] = [
  // Level 1: no tone mark
  ['gaa', 'กา', 'gaa', 'ko_kai', null, 'long', null, 'none', 'mid', 1],
  ['khaa_leg', 'ขา', 'kǎa', 'kho_khai', null, 'long', null, 'none', 'rising', 1],
  ['khaa_stuck', 'คา', 'kaa', 'kho_khwai', null, 'long', null, 'none', 'mid', 1],
  ['jaan', 'จาน', 'jaan', 'cho_chan', null, 'long', 'n', 'none', 'mid', 1],
  ['dii', 'ดี', 'dii', 'do_dek', null, 'long', null, 'none', 'mid', 1],
  ['huu', 'หู', 'hǔu', 'ho_hip', null, 'long', null, 'none', 'rising', 1],
  ['maa', 'มา', 'maa', 'mo_ma', null, 'long', null, 'none', 'mid', 1],
  ['nguu', 'งู', 'nguu', 'ngo_ngu', null, 'long', null, 'none', 'mid', 1],
  ['gat', 'กัด', 'gàt', 'ko_kai', null, 'short', 't', 'none', 'low', 1],
  ['bpaak', 'ปาก', 'bpàak', 'po_pla', null, 'long', 'k', 'none', 'low', 1],
  ['khap', 'ขับ', 'kàp', 'kho_khai', null, 'short', 'p', 'none', 'low', 1],
  ['suk', 'สุข', 'sùk', 'so_suea', null, 'short', 'k', 'none', 'low', 1],
  ['thung', 'ถุง', 'tǔng', 'tho_thung', null, 'short', 'ng', 'none', 'rising', 1],
  ['rak', 'รัก', 'rák', 'ro_ruea', null, 'short', 'k', 'none', 'high', 1],
  ['nok', 'นก', 'nók', 'no_nu', null, 'short', 'k', 'none', 'high', 1],
  ['maak', 'มาก', 'mâak', 'mo_ma', null, 'long', 'k', 'none', 'falling', 1],
  ['luuk', 'ลูก', 'lûuk', 'lo_ling', null, 'long', 'k', 'none', 'falling', 1],
  ['phuut', 'พูด', 'pûut', 'pho_phan', null, 'long', 't', 'none', 'falling', 1],
  ['dek', 'เด็ก', 'dèk', 'do_dek', null, 'short', 'k', 'none', 'low', 1],
  ['fon', 'ฝน', 'fǒn', 'fo_fa', null, 'short', 'n', 'none', 'rising', 1],
  ['fan', 'ฟัน', 'fan', 'fo_fan', null, 'short', 'n', 'none', 'mid', 1],
  ['suea', 'เสือ', 'sʉ̌a', 'so_suea', null, 'long', null, 'none', 'rising', 1],
  // Level 2: mai ek and mai tho
  ['gai', 'ไก่', 'gài', 'ko_kai', null, 'short', 'y', 'ek', 'low', 2],
  ['khai', 'ไข่', 'kài', 'kho_khai', null, 'short', 'y', 'ek', 'low', 2],
  ['phaw', 'พ่อ', 'pɔ̂ɔ', 'pho_phan', null, 'long', null, 'ek', 'falling', 2],
  ['mae', 'แม่', 'mɛ̂ɛ', 'mo_ma', null, 'long', null, 'ek', 'falling', 2],
  ['khaao', 'ข้าว', 'kâao', 'kho_khai', null, 'long', 'w', 'tho', 'falling', 2],
  ['baan', 'บ้าน', 'bâan', 'bo_baimai', null, 'long', 'n', 'tho', 'falling', 2],
  ['chaang', 'ช้าง', 'cháang', 'cho_chang', null, 'long', 'ng', 'tho', 'high', 2],
  ['maa_horse', 'ม้า', 'máa', 'mo_ma', null, 'long', null, 'tho', 'high', 2],
  ['naawng', 'น้อง', 'nɔ́ɔng', 'no_nu', null, 'long', 'ng', 'tho', 'high', 2],
  ['taw', 'ต่อ', 'dtɔ̀ɔ', 'to_tao', null, 'long', null, 'ek', 'low', 2],
  ['haa', 'ห้า', 'hâa', 'ho_hip', null, 'long', null, 'tho', 'falling', 2],
  ['mai_not', 'ไม่', 'mâi', 'mo_ma', null, 'short', 'y', 'ek', 'falling', 2],
  ['bpaa', 'ป่า', 'bpàa', 'po_pla', null, 'long', null, 'ek', 'low', 2],
  // Level 3: mai tri, mai chattawa, a leading ห or อ
  ['to', 'โต๊ะ', 'dtó', 'to_tao', null, 'short', null, 'tri', 'high', 3],
  ['jaa', 'จ๋า', 'jǎa', 'cho_chan', null, 'long', null, 'chattawa', 'rising', 3],
  ['bpui', 'ปุ๋ย', 'bpǔi', 'po_pla', null, 'short', 'y', 'chattawa', 'rising', 3],
  ['nuu', 'หนู', 'nǔu', 'no_nu', 'ห', 'long', null, 'none', 'rising', 3],
  ['maa_dog', 'หมา', 'mǎa', 'mo_ma', 'ห', 'long', null, 'none', 'rising', 3],
  ['ying', 'หญิง', 'yǐng', 'yo_ying', 'ห', 'short', 'ng', 'none', 'rising', 3],
  ['muu', 'หมู', 'mǔu', 'mo_ma', 'ห', 'long', null, 'none', 'rising', 3],
  ['yaa', 'อย่า', 'yàa', 'yo_yak', 'อ', 'long', null, 'ek', 'low', 3],
  ['mai_new', 'ใหม่', 'mài', 'mo_ma', 'ห', 'short', 'y', 'ek', 'low', 3],
  ['naa_face', 'หน้า', 'nâa', 'no_nu', 'ห', 'long', null, 'tho', 'falling', 3],
]

export const syllables: readonly Syllable[] = rows.map(([id, thai, roman, letterId, leading, length, final, mark, tone, level]) => ({
  id, thai, roman, letterId, leading, length, final, mark, tone, level,
}))

/** Tone marks available at each level. */
export const marksForLevel = (level: 1 | 2 | 3): ToneMark[] =>
  level === 1 ? ['none'] : level === 2 ? ['none', 'ek', 'tho'] : ['none', 'ek', 'tho', 'tri', 'chattawa']
