import type { Word } from '#shared/types/content'

// Common words for typing practice. Meanings live in i18n: content.word.<id>
export const words: readonly Word[] = [
  { id: 'sawatdii', thai: 'สวัสดี', roman: 'sà-wàt-dii' },
  { id: 'khaawpkhun', thai: 'ขอบคุณ', roman: 'kɔ̀ɔp-kun' },
  { id: 'thai', thai: 'ไทย', roman: 'tai' },
  { id: 'phaasaa', thai: 'ภาษา', roman: 'paa-sǎa' },
  { id: 'naam', thai: 'น้ำ', roman: 'náam' },
  { id: 'khaao', thai: 'ข้าว', roman: 'kâao' },
  { id: 'gin', thai: 'กิน', roman: 'gin' },
  { id: 'bpai', thai: 'ไป', roman: 'bpai' },
  { id: 'maa', thai: 'มา', roman: 'maa' },
  { id: 'dii', thai: 'ดี', roman: 'dii' },
  { id: 'rak', thai: 'รัก', roman: 'rák' },
  { id: 'baan', thai: 'บ้าน', roman: 'bâan' },
  { id: 'maeo', thai: 'แมว', roman: 'mɛɛo' },
  { id: 'maa_dog', thai: 'หมา', roman: 'mǎa' },
  { id: 'bplaa', thai: 'ปลา', roman: 'bplaa' },
  { id: 'chaang', thai: 'ช้าง', roman: 'cháang' },
  { id: 'ruea', thai: 'เรือ', roman: 'rʉa' },
  { id: 'jai', thai: 'ใจ', roman: 'jai' },
  { id: 'phuean', thai: 'เพื่อน', roman: 'pʉ̂an' },
  { id: 'roongrian', thai: 'โรงเรียน', roman: 'roong-rian' },
  { id: 'aroi', thai: 'อร่อย', roman: 'à-rɔ̀i' },
  { id: 'sanuk', thai: 'สนุก', roman: 'sà-nùk' },
  { id: 'talaat', thai: 'ตลาด', roman: 'dtà-làat' },
  { id: 'gaafae', thai: 'กาแฟ', roman: 'gaa-fɛɛ' },
  { id: 'phet', thai: 'เผ็ด', roman: 'pèt' },
  { id: 'raawn', thai: 'ร้อน', roman: 'rɔ́ɔn' },
  { id: 'yen', thai: 'เย็น', roman: 'yen' },
  { id: 'thalee', thai: 'ทะเล', roman: 'tá-lee' },
  { id: 'wannii', thai: 'วันนี้', roman: 'wan-níi' },
  { id: 'prungnii', thai: 'พรุ่งนี้', roman: 'prûng-níi' },
]

export const wordById: ReadonlyMap<string, Word> = new Map(words.map(w => [w.id, w]))
