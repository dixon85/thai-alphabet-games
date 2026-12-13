import type { LessonRef, Unit } from '#shared/types/content'

// The learning path (draft for the Thai teacher's review).
// Consonants follow ก–ฮ order with the rare letters moved to sets 8–9.
// Vowels follow the traditional chart in short/long pairs, long first so open syllables (กา, ดี) are readable early.

export const conceptIds = [
  'final_sounds',
  'live_dead',
  'tone_rules',
  'mai_ek',
  'mai_tho',
  'rare_marks',
  'leading_h',
  'hidden_vowels',
] as const

export type ConceptId = (typeof conceptIds)[number]

/** Keyboard basics: touch-typing home position before the first letters (optional; recommended on computers). */
export const keyboardLessons = ['home-position', 'reach', 'first-words'] as const

/** The introduction: six ungraded screens on how Thai writing works, before Keyboard basics (Stage 6.4). */
export const introLessons = ['how-thai-works'] as const

/**
 * Lessons renamed or merged, old id → new id (Stage 6.4: Mai tri and Mai chattawa became one lesson, The rare
 * tone marks). Saved progress is read through this map, in browser storage and in loaded files alike
 * (app/utils/progressFile.ts), so a lesson done under an old id stays done. Renaming in place needs no schema
 * version: an old id is never written again, and reading a new id through the map changes nothing.
 */
export const lessonRenames: Readonly<Record<string, string>> = {
  'concept-3/mai_tri': 'concept-3/rare_marks',
  'concept-3/mai_chattawa': 'concept-3/rare_marks',
}

export const units: readonly Unit[] = [
  { id: 'intro', kind: 'intro', number: 0, letters: [], vowels: [], concepts: [], rare: false, toneRules: 0, lessons: [...introLessons] },
  { id: 'keyboard', kind: 'keyboard', number: 1, letters: [], vowels: [], concepts: [], rare: false, toneRules: 0, lessons: [...keyboardLessons] },
  { id: 'set-1', kind: 'set', number: 2, letters: ['ko_kai', 'kho_khai', 'kho_khwai', 'ngo_ngu', 'cho_chan'], vowels: ['sara_aa', 'sara_a'], concepts: [], rare: false, toneRules: 0 },
  { id: 'set-2', kind: 'set', number: 3, letters: ['cho_ching', 'cho_chang', 'so_so', 'yo_ying', 'no_nen'], vowels: ['sara_ii', 'sara_i'], concepts: [], rare: false, toneRules: 0 },
  { id: 'set-3', kind: 'set', number: 4, letters: ['do_dek', 'to_tao', 'tho_thung', 'tho_thahan', 'tho_thong'], vowels: ['sara_uu', 'sara_u'], concepts: [], rare: false, toneRules: 0 },
  { id: 'set-4', kind: 'set', number: 5, letters: ['no_nu', 'bo_baimai', 'po_pla', 'pho_phueng', 'fo_fa'], vowels: ['sara_uue', 'sara_ue'], concepts: [], rare: false, toneRules: 0 },
  { id: 'set-5', kind: 'set', number: 6, letters: ['pho_phan', 'fo_fan', 'pho_samphao', 'mo_ma', 'yo_yak'], vowels: ['sara_ee', 'sara_e'], concepts: [], rare: false, toneRules: 0 },
  { id: 'concept-1', kind: 'concept', number: 7, letters: [], vowels: [], concepts: ['final_sounds', 'live_dead', 'tone_rules'], rare: false, toneRules: 1 },
  { id: 'set-6', kind: 'set', number: 8, letters: ['ro_ruea', 'lo_ling', 'wo_waen', 'so_sala', 'so_ruesi'], vowels: ['sara_aae', 'sara_ae'], concepts: [], rare: false, toneRules: 1 },
  { id: 'concept-2', kind: 'concept', number: 9, letters: [], vowels: [], concepts: ['mai_ek', 'mai_tho'], rare: false, toneRules: 2 },
  { id: 'set-7', kind: 'set', number: 10, letters: ['so_suea', 'ho_hip', 'o_ang', 'ho_nokhuk'], vowels: ['sara_oo', 'sara_o'], concepts: [], rare: false, toneRules: 2 },
  { id: 'concept-3', kind: 'concept', number: 11, letters: [], vowels: [], concepts: ['rare_marks', 'leading_h'], rare: false, toneRules: 3 },
  { id: 'set-8', kind: 'set', number: 12, letters: ['kho_khuat', 'kho_khon', 'kho_rakhang', 'cho_choe', 'do_chada'], vowels: ['sara_aaw', 'sara_aw'], concepts: [], rare: true, toneRules: 3 },
  { id: 'set-9', kind: 'set', number: 13, letters: ['to_patak', 'tho_than', 'tho_montho', 'tho_phuthao', 'lo_chula'], vowels: ['sara_ooe', 'sara_oe'], concepts: [], rare: true, toneRules: 3 },
  { id: 'concept-4', kind: 'concept', number: 14, letters: [], vowels: [], concepts: ['hidden_vowels'], rare: false, toneRules: 3 },
  { id: 'vowels-a', kind: 'vowelSet', number: 15, letters: [], vowels: ['sara_iia', 'sara_ia', 'sara_uuea', 'sara_uea', 'sara_uua', 'sara_ua'], concepts: [], rare: false, toneRules: 3 },
  { id: 'vowels-b', kind: 'vowelSet', number: 16, letters: [], vowels: ['sara_am', 'sara_ai_maimuan', 'sara_ai_maimalai', 'sara_ao', 'ru', 'ruu'], concepts: [], rare: false, toneRules: 3 },
]

/**
 * Saved lesson records with renamed ids moved to their new ids. Two old lessons that became one keep the best
 * of both: the higher accuracies, the first completion and the latest.
 */
export function renameLessons<T extends { accuracy: number, newItemAccuracy: number, firstAt: number, at: number }>(lessons: Readonly<Record<string, T>>): Record<string, T> {
  const out: Record<string, T> = {}
  for (const [oldId, record] of Object.entries(lessons)) {
    const id = lessonRenames[oldId] ?? oldId
    const had = out[id]
    out[id] = had
      ? { ...record, accuracy: Math.max(had.accuracy, record.accuracy), newItemAccuracy: Math.max(had.newItemAccuracy, record.newItemAccuracy), firstAt: Math.min(had.firstAt, record.firstAt), at: Math.max(had.at, record.at) }
      : record
  }
  return out
}

export const unitById: ReadonlyMap<string, Unit> = new Map(units.map(u => [u.id, u]))

/** Every letter and vowel id taught up to and including the given unit, in teaching order. */
export function itemsTaughtThrough(unitId: string): { letters: string[], vowels: string[] } {
  const letters: string[] = []
  const vowelIds: string[] = []
  for (const unit of units) {
    letters.push(...unit.letters)
    vowelIds.push(...unit.vowels)
    if (unit.id === unitId) break
  }
  return { letters, vowels: vowelIds }
}

/**
 * The lessons of a unit, in order. Sets put their long vowel second, so a real word (กา, ดี) can be read
 * after two lessons, and the short vowel last: [letter 1, long vowel, letters 2–5, short vowel].
 */
export function lessonsOf(unit: Unit): LessonRef[] {
  const ref = (item: string, kind: LessonRef['kind']): LessonRef => ({ id: `${unit.id}/${item}`, unitId: unit.id, item, kind })
  if (unit.kind === 'intro') return (unit.lessons ?? []).map(id => ref(id, 'intro'))
  if (unit.kind === 'keyboard') return (unit.lessons ?? []).map(id => ref(id, 'keyboard'))
  if (unit.kind === 'concept') return unit.concepts.map(id => ref(id, 'concept'))
  if (unit.kind === 'vowelSet') return unit.vowels.map(id => ref(id, 'vowel'))
  const [first, ...rest] = unit.letters
  const [long, short] = unit.vowels
  return [
    ...(first ? [ref(first, 'letter')] : []),
    ...(long ? [ref(long, 'vowel')] : []),
    ...rest.map(id => ref(id, 'letter')),
    ...(short ? [ref(short, 'vowel')] : []),
  ]
}

/**
 * The letters and vowels a unit teaches, in lesson order (ก อา ข ค ง จ อะ). Any list that shows a unit's items
 * together comes from here, so it matches the lessons page (guarded by tests/unit/lessonOrder.test.ts).
 */
export function itemsInLessonOrder(unit: Unit): string[] {
  return lessonsOf(unit).filter(l => l.kind === 'letter' || l.kind === 'vowel').map(l => l.item)
}

/** Every lesson on the path, in order. */
export const allLessons: readonly LessonRef[] = units.flatMap(lessonsOf)
export const lessonById: ReadonlyMap<string, LessonRef> = new Map(allLessons.map(l => [l.id, l]))

/**
 * How many of the recorded lessons still exist. A record whose lesson was renamed or removed (it would need an
 * id migration: tests/unit/ids.test.ts) never counts, so it can't inflate "Lessons done".
 */
export function countLessonsDone(done: Readonly<Record<string, unknown>>): number {
  return Object.keys(done).filter(id => lessonById.has(id)).length
}

/** Units that end with set practice and a graded result. */
export const isGradedUnit = (unit: Unit) => unit.kind === 'set' || unit.kind === 'vowelSet'

/** Tone rules taught before a lesson starts: those of the units completed before its unit. */
export function toneRulesBefore(unitId: string): 0 | 1 | 2 | 3 {
  let level: 0 | 1 | 2 | 3 = 0
  for (const unit of units) {
    if (unit.id === unitId) break
    level = unit.toneRules
  }
  return level
}

/** Letters and vowels taught before a lesson (earlier units, then earlier lessons in its own unit). */
export function itemsBefore(lessonId: string): { letters: string[], vowels: string[] } {
  const letterIds: string[] = []
  const vowelIds: string[] = []
  for (const lesson of allLessons) {
    if (lesson.id === lessonId) break
    if (lesson.kind === 'letter') letterIds.push(lesson.item)
    if (lesson.kind === 'vowel') vowelIds.push(lesson.item)
  }
  return { letters: letterIds, vowels: vowelIds }
}
