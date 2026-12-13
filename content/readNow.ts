// "Words you can read now" (Stage 6.4): at the end of each set, real words spelt only with the letters, vowels and
// tone marks taught so far (guarded by tests/unit/readNow.test.ts). Before Concept 1 a word ends only in a vowel or in
// ง or น, whose end sound matches its start sound; no word needs the unwritten o (คน) or a two-consonant start (ปลา) before
// Concept 4 teaches them. Meanings are in i18n: content.readNow.<id>.

export interface ReadNowWord {
  id: string
  thai: string
  /** Paiboon+ */
  roman: string
}

/** New words by unit id, in the order shown. */
export const readNowWords: Readonly<Record<string, readonly ReadNowWord[]>> = {
  'set-1': [
    { id: 'gaa', thai: 'กา', roman: 'gaa' },
    { id: 'kaa', thai: 'ขา', roman: 'kǎa' },
    { id: 'kaa_stuck', thai: 'คา', roman: 'kaa' },
    { id: 'ngaa', thai: 'งา', roman: 'ngaa' },
    { id: 'ja', thai: 'จะ', roman: 'jà' },
    { id: 'kaang', thai: 'คาง', roman: 'kaang' },
    { id: 'jaang', thai: 'จาง', roman: 'jaang' },
  ],
  'set-2': [
    { id: 'chaa', thai: 'ชา', roman: 'chaa' },
    { id: 'king', thai: 'ขิง', roman: 'kǐng' },
    { id: 'ching', thai: 'ชิง', roman: 'ching' },
    { id: 'chii', thai: 'ชี', roman: 'chii' },
  ],
  'set-3': [
    { id: 'dii', thai: 'ดี', roman: 'dii' },
    { id: 'dtaa', thai: 'ตา', roman: 'dtaa' },
    { id: 'taa', thai: 'ทา', roman: 'taa' },
    { id: 'duu', thai: 'ดู', roman: 'duu' },
    { id: 'tuu', thai: 'ถู', roman: 'tǔu' },
    { id: 'du', thai: 'ดุ', roman: 'dù' },
    { id: 'nguu', thai: 'งู', roman: 'nguu' },
    { id: 'tung', thai: 'ถุง', roman: 'tǔng' },
    { id: 'taang', thai: 'ทาง', roman: 'taang' },
  ],
  'set-4': [
    { id: 'naa', thai: 'นา', roman: 'naa' },
    { id: 'bpuu', thai: 'ปู', roman: 'bpuu' },
    { id: 'bpii', thai: 'ปี', roman: 'bpii' },
    { id: 'pii', thai: 'ผี', roman: 'pǐi' },
    { id: 'faa', thai: 'ฝา', roman: 'fǎa' },
    { id: 'bin', thai: 'บิน', roman: 'bin' },
    { id: 'gin', thai: 'กิน', roman: 'gin' },
    { id: 'din', thai: 'ดิน', roman: 'din' },
    { id: 'tueue', thai: 'ถือ', roman: 'tʉ̌ʉ' },
    { id: 'bpueuen', thai: 'ปืน', roman: 'bpʉʉn' },
  ],
  'set-5': [
    { id: 'maa', thai: 'มา', roman: 'maa' },
    { id: 'mii', thai: 'มี', roman: 'mii' },
    { id: 'mueue', thai: 'มือ', roman: 'mʉʉ' },
    { id: 'yaa', thai: 'ยา', roman: 'yaa' },
    { id: 'paa', thai: 'พา', roman: 'paa' },
    { id: 'yueuen', thai: 'ยืน', roman: 'yʉʉn' },
    { id: 'faang', thai: 'ฟาง', roman: 'faang' },
    { id: 'tee', thai: 'เท', roman: 'tee' },
  ],
  'set-6': [
    { id: 'maak', thai: 'มาก', roman: 'mâak' },
    { id: 'maeaeo', thai: 'แมว', roman: 'mɛɛo' },
    { id: 'daeaeng', thai: 'แดง', roman: 'dɛɛng' },
    { id: 'paeaeng', thai: 'แพง', roman: 'pɛɛng' },
    { id: 'ling', thai: 'ลิง', roman: 'ling' },
    { id: 'kaao', thai: 'ขาว', roman: 'kǎao' },
    { id: 'daao', thai: 'ดาว', roman: 'daao' },
    { id: 'laao', thai: 'ลาว', roman: 'laao' },
    { id: 'kaeaek', thai: 'แขก', roman: 'kɛ̀ɛk' },
    { id: 'riip', thai: 'รีบ', roman: 'rîip' },
    { id: 'saa_laa', thai: 'ศาลา', roman: 'sǎa-laa' },
  ],
  'set-7': [
    { id: 'sii', thai: 'สี', roman: 'sǐi' },
    { id: 'saam', thai: 'สาม', roman: 'sǎam' },
    { id: 'huu', thai: 'หู', roman: 'hǔu' },
    { id: 'haa', thai: 'ห้า', roman: 'hâa' },
    { id: 'aa_haan', thai: 'อาหาร', roman: 'aa-hǎan' },
    { id: 'baan', thai: 'บ้าน', roman: 'bâan' },
    { id: 'kaao_rice', thai: 'ข้าว', roman: 'kâao' },
    { id: 'maeae', thai: 'แม่', roman: 'mɛ̂ɛ' },
    { id: 'chaang', thai: 'ช้าง', roman: 'cháang' },
    { id: 'bpaa', thai: 'ป่า', roman: 'bpàa' },
    { id: 'moong', thai: 'โมง', roman: 'moong' },
  ],
  'set-8': [
    { id: 'kawaw', thai: 'ขอ', roman: 'kɔ̌ɔ' },
    { id: 'rawaw', thai: 'รอ', roman: 'rɔɔ' },
    { id: 'sawawng', thai: 'สอง', roman: 'sɔ̌ɔng' },
    { id: 'pawaw', thai: 'พ่อ', roman: 'pɔ̂ɔ' },
    { id: 'rawawn', thai: 'ร้อน', roman: 'rɔ́ɔn' },
    { id: 'gaw', thai: 'เกาะ', roman: 'gɔ̀' },
    { id: 'tawawng', thai: 'ทอง', roman: 'tɔɔng' },
    { id: 'kawawp_kun', thai: 'ขอบคุณ', roman: 'kɔ̀ɔp-kun' },
    { id: 'maa_dog', thai: 'หมา', roman: 'mǎa' },
    { id: 'nuu', thai: 'หนู', roman: 'nǔu' },
    { id: 'kawawng', thai: 'ฆ้อง', roman: 'kɔ́ɔng' },
  ],
  'set-9': [
    { id: 'toeoe', thai: 'เธอ', roman: 'təə' },
    { id: 'joeoe', thai: 'เจอ', roman: 'jəə' },
    { id: 'doeoen', thai: 'เดิน', roman: 'dəən' },
    { id: 'ngoen', thai: 'เงิน', roman: 'ngən' },
    { id: 'bpoeoet', thai: 'เปิด', roman: 'bpə̀ət' },
    { id: 'taan', thai: 'ฐาน', roman: 'tǎan' },
    { id: 'ju_laa', thai: 'จุฬา', roman: 'jù-laa' },
  ],
  'vowels-a': [
    { id: 'rian', thai: 'เรียน', roman: 'rian' },
    { id: 'roong_rian', thai: 'โรงเรียน', roman: 'roong-rian' },
    { id: 'kian', thai: 'เขียน', roman: 'kǐan' },
    { id: 'suea', thai: 'เสือ', roman: 'sʉ̌a' },
    { id: 'ruea', thai: 'เรือ', roman: 'rʉa' },
    { id: 'puean', thai: 'เพื่อน', roman: 'pʉ̂an' },
    { id: 'dtua', thai: 'ตัว', roman: 'dtua' },
    { id: 'hua', thai: 'หัว', roman: 'hǔa' },
  ],
  'vowels-b': [
    { id: 'naam', thai: 'น้ำ', roman: 'náam' },
    { id: 'tam', thai: 'ทำ', roman: 'tam' },
    { id: 'jai', thai: 'ใจ', roman: 'jai' },
    { id: 'bpai', thai: 'ไป', roman: 'bpai' },
    { id: 'gai', thai: 'ไก่', roman: 'gài' },
    { id: 'mai', thai: 'ใหม่', roman: 'mài' },
    { id: 'kao', thai: 'เขา', roman: 'kǎo' },
    { id: 'rao', thai: 'เรา', roman: 'rao' },
    { id: 'rue_duu', thai: 'ฤดู', roman: 'rʉ́-duu' },
  ],
}
