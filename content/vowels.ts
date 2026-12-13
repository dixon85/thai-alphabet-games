import type { Vowel } from '#shared/types/content'

// Vowels in traditional chart order, written around the placeholder อ.
// Romanisation is Paiboon+. Meanings of example words live in i18n: content.vowelExample.<id>
// Out of scope for v1: ฦ and ฦๅ.

export const vowels: readonly Vowel[] = [
  { id: 'sara_a', form: 'อะ', roman: 'a', length: 'short', position: ['after'], pairId: 'sara_aa', examples: [
    { id: 'na', thai: 'นะ', roman: 'ná' },
    { id: 'ja', thai: 'จะ', roman: 'jà' },
  ] },
  { id: 'sara_aa', form: 'อา', roman: 'aa', length: 'long', position: ['after'], pairId: 'sara_a', examples: [
    { id: 'taa', thai: 'ตา', roman: 'dtaa' },
    { id: 'maa', thai: 'มา', roman: 'maa' },
  ] },
  { id: 'sara_i', form: 'อิ', roman: 'i', length: 'short', position: ['above'], pairId: 'sara_ii', examples: [
    { id: 'gin', thai: 'กิน', roman: 'gin' },
    { id: 'din', thai: 'ดิน', roman: 'din' },
  ] },
  { id: 'sara_ii', form: 'อี', roman: 'ii', length: 'long', position: ['above'], pairId: 'sara_i', examples: [
    { id: 'dii', thai: 'ดี', roman: 'dii' },
    { id: 'bpii', thai: 'ปี', roman: 'bpii' },
  ] },
  { id: 'sara_ue', form: 'อึ', roman: 'ʉ', length: 'short', position: ['above'], pairId: 'sara_uue', examples: [
    { id: 'tuek', thai: 'ตึก', roman: 'dtʉ̀k' },
    { id: 'nuek', thai: 'นึก', roman: 'nʉ́k' },
  ] },
  { id: 'sara_uue', form: 'อือ', roman: 'ʉʉ', length: 'long', position: ['above', 'after'], pairId: 'sara_ue', examples: [
    { id: 'muue', thai: 'มือ', roman: 'mʉʉ' },
    { id: 'tuue', thai: 'ถือ', roman: 'tʉ̌ʉ' },
  ] },
  { id: 'sara_u', form: 'อุ', roman: 'u', length: 'short', position: ['below'], pairId: 'sara_uu', examples: [
    { id: 'du', thai: 'ดุ', roman: 'dù' },
    { id: 'suk', thai: 'สุข', roman: 'sùk' },
  ] },
  { id: 'sara_uu', form: 'อู', roman: 'uu', length: 'long', position: ['below'], pairId: 'sara_u', examples: [
    { id: 'duu', thai: 'ดู', roman: 'duu' },
    { id: 'huu', thai: 'หู', roman: 'hǔu' },
  ] },
  { id: 'sara_e', form: 'เอะ', roman: 'e', length: 'short', position: ['before', 'after'], pairId: 'sara_ee', examples: [
    { id: 'te', thai: 'เตะ', roman: 'dtè' },
    { id: 'le', thai: 'เละ', roman: 'lé' },
  ] },
  { id: 'sara_ee', form: 'เอ', roman: 'ee', length: 'long', position: ['before'], pairId: 'sara_e', examples: [
    { id: 'thalee', thai: 'ทะเล', roman: 'tá-lee' },
    { id: 'tee', thai: 'เท', roman: 'tee' },
  ] },
  { id: 'sara_ae', form: 'แอะ', roman: 'ɛ', length: 'short', position: ['before', 'after'], pairId: 'sara_aae', examples: [
    { id: 'gae', thai: 'แกะ', roman: 'gɛ̀' },
    { id: 'phae', thai: 'แพะ', roman: 'pɛ́' },
  ] },
  { id: 'sara_aae', form: 'แอ', roman: 'ɛɛ', length: 'long', position: ['before'], pairId: 'sara_ae', examples: [
    { id: 'maae', thai: 'แม่', roman: 'mɛ̂ɛ' },
    { id: 'maeo', thai: 'แมว', roman: 'mɛɛo' },
  ] },
  { id: 'sara_o', form: 'โอะ', roman: 'o', length: 'short', position: ['before', 'after'], pairId: 'sara_oo', examples: [
    { id: 'to', thai: 'โต๊ะ', roman: 'dtó' },
    { id: 'nok', thai: 'นก', roman: 'nók' },
  ] },
  { id: 'sara_oo', form: 'โอ', roman: 'oo', length: 'long', position: ['before'], pairId: 'sara_o', examples: [
    { id: 'moong', thai: 'โมง', roman: 'moong' },
    { id: 'too', thai: 'โต', roman: 'dtoo' },
  ] },
  { id: 'sara_aw', form: 'เอาะ', roman: 'ɔ', length: 'short', position: ['before', 'after'], pairId: 'sara_aaw', examples: [
    { id: 'gaw', thai: 'เกาะ', roman: 'gɔ̀' },
    { id: 'phraw', thai: 'เพราะ', roman: 'prɔ́' },
  ] },
  { id: 'sara_aaw', form: 'ออ', roman: 'ɔɔ', length: 'long', position: ['after'], pairId: 'sara_aw', examples: [
    { id: 'phaaw', thai: 'พ่อ', roman: 'pɔ̂ɔ' },
    { id: 'raaw', thai: 'รอ', roman: 'rɔɔ' },
  ] },
  { id: 'sara_oe', form: 'เออะ', roman: 'ə', length: 'short', position: ['before', 'after'], pairId: 'sara_ooe', examples: [
    { id: 'loe', thai: 'เลอะ', roman: 'lə́' },
    { id: 'thoe', thai: 'เถอะ', roman: 'tə̀' },
  ] },
  { id: 'sara_ooe', form: 'เออ', roman: 'əə', length: 'long', position: ['before', 'after'], pairId: 'sara_oe', examples: [
    { id: 'thooe', thai: 'เธอ', roman: 'təə' },
    { id: 'jooe', thai: 'เจอ', roman: 'jəə' },
    // Before a final consonant เออ is written เอิ (content.vowelNote.sara_ooe).
    { id: 'dooen', thai: 'เดิน', roman: 'dəən' },
  ] },
  { id: 'sara_ia', form: 'เอียะ', roman: 'ia', length: 'short', position: ['before', 'above', 'after'], pairId: 'sara_iia', examples: [
    { id: 'phia', thai: 'เผียะ', roman: 'pìa' },
  ] },
  { id: 'sara_iia', form: 'เอีย', roman: 'ia', length: 'long', position: ['before', 'above', 'after'], pairId: 'sara_ia', examples: [
    { id: 'miia', thai: 'เมีย', roman: 'mia' },
    { id: 'siiang', thai: 'เสียง', roman: 'sǐang' },
  ] },
  { id: 'sara_uea', form: 'เอือะ', roman: 'ʉa', length: 'short', position: ['before', 'above', 'after'], pairId: 'sara_uuea', examples: [] },
  { id: 'sara_uuea', form: 'เอือ', roman: 'ʉa', length: 'long', position: ['before', 'above', 'after'], pairId: 'sara_uea', examples: [
    { id: 'ruuea', thai: 'เรือ', roman: 'rʉa' },
    { id: 'suuea', thai: 'เสือ', roman: 'sʉ̌a' },
  ] },
  { id: 'sara_ua', form: 'อัวะ', roman: 'ua', length: 'short', position: ['above', 'after'], pairId: 'sara_uua', examples: [
    { id: 'phua', thai: 'ผัวะ', roman: 'pùa' },
  ] },
  { id: 'sara_uua', form: 'อัว', roman: 'ua', length: 'long', position: ['above', 'after'], pairId: 'sara_ua', examples: [
    { id: 'tuua', thai: 'ตัว', roman: 'dtua' },
    { id: 'wuua', thai: 'วัว', roman: 'wua' },
  ] },
  { id: 'sara_am', form: 'อำ', roman: 'am', length: 'short', position: ['above', 'after'], pairId: null, examples: [
    { id: 'tham', thai: 'ทำ', roman: 'tam' },
    { id: 'jam', thai: 'จำ', roman: 'jam' },
  ] },
  { id: 'sara_ai_maimuan', form: 'ใอ', roman: 'ai', length: 'short', position: ['before'], pairId: null, examples: [
    { id: 'jai', thai: 'ใจ', roman: 'jai' },
    { id: 'mai', thai: 'ใหม่', roman: 'mài' },
  ] },
  { id: 'sara_ai_maimalai', form: 'ไอ', roman: 'ai', length: 'short', position: ['before'], pairId: null, examples: [
    { id: 'bpai', thai: 'ไป', roman: 'bpai' },
    { id: 'gai', thai: 'ไก่', roman: 'gài' },
  ] },
  { id: 'sara_ao', form: 'เอา', roman: 'ao', length: 'short', position: ['before', 'after'], pairId: null, examples: [
    { id: 'khao', thai: 'เขา', roman: 'kǎo' },
    { id: 'rao', thai: 'เรา', roman: 'rao' },
  ] },
  { id: 'ru', form: 'ฤ', roman: 'rʉ', length: 'short', position: [], pairId: 'ruu', examples: [
    { id: 'ruedu', thai: 'ฤดู', roman: 'rʉ́-duu' },
  ] },
  { id: 'ruu', form: 'ฤๅ', roman: 'rʉʉ', length: 'long', position: [], pairId: 'ru', examples: [
    { id: 'ruusii', thai: 'ฤๅษี', roman: 'rʉʉ-sǐi' },
  ] },
]

export const vowelById: ReadonlyMap<string, Vowel> = new Map(vowels.map(v => [v.id, v]))
