import type { Letter } from '#shared/types/content'

// The 44 Thai consonants in alphabet order (ก–ฮ).
// Romanisation is Paiboon+. Meanings live in i18n: content.letter.<id>.meaning
// Emoji are placeholders until the AI-generated picture words are approved.

type Row = [
  id: string,
  char: string,
  cls: Letter['class'],
  initial: string,
  final: Letter['final'],
  pictureWord: string,
  nameRoman: string,
  image: string,
  rare?: boolean,
  obsolete?: boolean,
]

const rows: Row[] = [
  ['ko_kai', 'ก', 'mid', 'g', 'k', 'ไก่', 'gɔɔ gài', '🐔'],
  ['kho_khai', 'ข', 'high', 'k', 'k', 'ไข่', 'kɔ̌ɔ kài', '🥚'],
  ['kho_khuat', 'ฃ', 'high', 'k', 'k', 'ขวด', 'kɔ̌ɔ kùat', '🍾', true, true],
  ['kho_khwai', 'ค', 'low', 'k', 'k', 'ควาย', 'kɔɔ kwaai', '🐃'],
  ['kho_khon', 'ฅ', 'low', 'k', 'k', 'คน', 'kɔɔ kon', '🧍', true, true],
  ['kho_rakhang', 'ฆ', 'low', 'k', 'k', 'ระฆัง', 'kɔɔ rá-kang', '🔔', true],
  ['ngo_ngu', 'ง', 'low', 'ng', 'ng', 'งู', 'ngɔɔ nguu', '🐍'],
  ['cho_chan', 'จ', 'mid', 'j', 't', 'จาน', 'jɔɔ jaan', '🍽️'],
  ['cho_ching', 'ฉ', 'high', 'ch', null, 'ฉิ่ง', 'chɔ̌ɔ chìng', '🥁'],
  ['cho_chang', 'ช', 'low', 'ch', 't', 'ช้าง', 'chɔɔ cháang', '🐘'],
  ['so_so', 'ซ', 'low', 's', 't', 'โซ่', 'sɔɔ sôo', '⛓️'],
  ['cho_choe', 'ฌ', 'low', 'ch', null, 'เฌอ', 'chɔɔ chəə', '🌳', true],
  ['yo_ying', 'ญ', 'low', 'y', 'n', 'หญิง', 'yɔɔ yǐng', '👩'],
  ['do_chada', 'ฎ', 'mid', 'd', 't', 'ชฎา', 'dɔɔ chá-daa', '👑', true],
  ['to_patak', 'ฏ', 'mid', 'dt', 't', 'ปฏัก', 'dtɔɔ bpà-dtàk', '🦯', true],
  ['tho_than', 'ฐ', 'high', 't', 't', 'ฐาน', 'tɔ̌ɔ tǎan', '🗿', true],
  ['tho_montho', 'ฑ', 'low', 't', 't', 'มณโฑ', 'tɔɔ mon-too', '👸', true],
  ['tho_phuthao', 'ฒ', 'low', 't', 't', 'ผู้เฒ่า', 'tɔɔ pûu-tâo', '👴', true],
  ['no_nen', 'ณ', 'low', 'n', 'n', 'เณร', 'nɔɔ neen', '🙏'],
  ['do_dek', 'ด', 'mid', 'd', 't', 'เด็ก', 'dɔɔ dèk', '🧒'],
  ['to_tao', 'ต', 'mid', 'dt', 't', 'เต่า', 'dtɔɔ dtào', '🐢'],
  ['tho_thung', 'ถ', 'high', 't', 't', 'ถุง', 'tɔ̌ɔ tǔng', '👝'],
  ['tho_thahan', 'ท', 'low', 't', 't', 'ทหาร', 'tɔɔ tá-hǎan', '💂'],
  ['tho_thong', 'ธ', 'low', 't', 't', 'ธง', 'tɔɔ tong', '🚩'],
  ['no_nu', 'น', 'low', 'n', 'n', 'หนู', 'nɔɔ nǔu', '🐭'],
  ['bo_baimai', 'บ', 'mid', 'b', 'p', 'ใบไม้', 'bɔɔ bai-máai', '🍃'],
  ['po_pla', 'ป', 'mid', 'bp', 'p', 'ปลา', 'bpɔɔ bplaa', '🐟'],
  ['pho_phueng', 'ผ', 'high', 'p', null, 'ผึ้ง', 'pɔ̌ɔ pʉ̂ng', '🐝'],
  ['fo_fa', 'ฝ', 'high', 'f', null, 'ฝา', 'fɔ̌ɔ fǎa', '🫙'],
  ['pho_phan', 'พ', 'low', 'p', 'p', 'พาน', 'pɔɔ paan', '🏺'],
  ['fo_fan', 'ฟ', 'low', 'f', 'p', 'ฟัน', 'fɔɔ fan', '🦷'],
  ['pho_samphao', 'ภ', 'low', 'p', 'p', 'สำเภา', 'pɔɔ sǎm-pao', '🚢'],
  ['mo_ma', 'ม', 'low', 'm', 'm', 'ม้า', 'mɔɔ máa', '🐴'],
  ['yo_yak', 'ย', 'low', 'y', 'y', 'ยักษ์', 'yɔɔ yák', '👹'],
  ['ro_ruea', 'ร', 'low', 'r', 'n', 'เรือ', 'rɔɔ rʉa', '🚣'],
  ['lo_ling', 'ล', 'low', 'l', 'n', 'ลิง', 'lɔɔ ling', '🐒'],
  ['wo_waen', 'ว', 'low', 'w', 'w', 'แหวน', 'wɔɔ wɛ̌ɛn', '💍'],
  ['so_sala', 'ศ', 'high', 's', 't', 'ศาลา', 'sɔ̌ɔ sǎa-laa', '🛖'],
  ['so_ruesi', 'ษ', 'high', 's', 't', 'ฤๅษี', 'sɔ̌ɔ rʉʉ-sǐi', '🧙'],
  ['so_suea', 'ส', 'high', 's', 't', 'เสือ', 'sɔ̌ɔ sʉ̌a', '🐅'],
  ['ho_hip', 'ห', 'high', 'h', null, 'หีบ', 'hɔ̌ɔ hìip', '🧰'],
  ['lo_chula', 'ฬ', 'low', 'l', 'n', 'จุฬา', 'lɔɔ jù-laa', '🪁', true],
  ['o_ang', 'อ', 'mid', '', null, 'อ่าง', 'ɔɔ àang', '🛁'],
  ['ho_nokhuk', 'ฮ', 'low', 'h', null, 'นกฮูก', 'hɔɔ nók-hûuk', '🦉'],
]

export const letters: readonly Letter[] = rows.map(
  ([id, char, cls, initial, final, pictureWord, nameRoman, image, rare = false, obsolete = false]) => ({
    id,
    char,
    class: cls,
    initial,
    final,
    pictureWord,
    nameRoman,
    image,
    rare,
    obsolete,
  }),
)

export const letterById: ReadonlyMap<string, Letter> = new Map(letters.map(l => [l.id, l]))
export const letterByChar: ReadonlyMap<string, Letter> = new Map(letters.map(l => [l.char, l]))

/** Letter ids that sound identical as a bare syllable (same initial and class), so the Listening Quiz never offers one against another. */
export function sameSoundIds(letter: Letter): string[] {
  return letters
    .filter(l => l.id !== letter.id && l.initial === letter.initial && l.class === letter.class)
    .map(l => l.id)
}

/** Groups of letters learners confuse by shape. Used for look-alike distractors. */
export const lookAlikeGroups: readonly (readonly string[])[] = [
  ['บ', 'ป', 'ษ'],
  ['ด', 'ต', 'ค', 'ศ'],
  ['ถ', 'ภ', 'ฎ', 'ฏ'],
  ['ข', 'ช', 'ซ', 'ฃ'],
  ['ผ', 'ฝ', 'พ', 'ฟ'],
  ['ม', 'ภ', 'ฆ'],
  ['ว', 'ร', 'ธ'],
  ['ท', 'ฑ', 'ห', 'ฬ'],
  ['น', 'ม', 'ห', 'ฬ'],
  ['ฉ', 'จ', 'ล'],
  ['ย', 'ญ', 'ฐ'],
  ['ณ', 'ฌ', 'ญ'],
  ['อ', 'ฮ', 'ข'],
  ['ค', 'ฅ', 'ด'],
  ['ก', 'ถ', 'ภ'],
]
