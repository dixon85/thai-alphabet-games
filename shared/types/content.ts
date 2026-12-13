// Language-neutral content types shared by the app and (from Stage 5) the server.
// Every human-readable string lives in i18n (content.json), keyed by the ids below.

export type ConsonantClass = 'mid' | 'high' | 'low'
export type Tone = 'mid' | 'low' | 'falling' | 'high' | 'rising'
/** The sound a consonant makes at the end of a syllable. `null` = never used as a final. */
export type FinalGroup = 'k' | 't' | 'p' | 'ng' | 'n' | 'm' | 'y' | 'w' | null
export type ToneMark = 'none' | 'ek' | 'tho' | 'tri' | 'chattawa'
export type VowelLength = 'short' | 'long'
export type VowelPosition = 'before' | 'after' | 'above' | 'below'

export interface KeyPosition {
  /** `KeyboardEvent.code` of the physical key on a Kedmanee layout. */
  code: string
  shift: boolean
}

export interface Letter {
  id: string
  char: string
  class: ConsonantClass
  /** Paiboon+ start sound, e.g. 'g', 'k', 'dt'. Empty for the silent อ. */
  initial: string
  final: FinalGroup
  /** The picture word in Thai, e.g. 'ไก่'. */
  pictureWord: string
  /** Paiboon+ of the full letter name, e.g. 'gɔɔ gài'. */
  nameRoman: string
  /** Emoji placeholder until the AI-generated images are approved. */
  image: string
  rare: boolean
  obsolete: boolean
}

export interface Vowel {
  id: string
  /** The vowel written around the placeholder อ, e.g. 'อา'. */
  form: string
  /** Paiboon+ vowel sound, e.g. 'aa'. */
  roman: string
  length: VowelLength
  position: VowelPosition[]
  /** Its short/long partner, if it has one. */
  pairId: string | null
  /** Example words, each with its Paiboon+ reading. Meanings are in i18n. */
  examples: VowelExample[]
}

export interface VowelExample {
  id: string
  thai: string
  roman: string
}

export interface Word {
  id: string
  thai: string
  roman: string
}

export type UnitKind = 'intro' | 'keyboard' | 'set' | 'concept' | 'vowelSet'

/** How much of the tone system a unit has taught: 0 none, 1 unmarked syllables, 2 adds ่ ้, 3 complete. */
export type ToneRuleLevel = 0 | 1 | 2 | 3

export interface Unit {
  id: string
  kind: UnitKind
  number: number
  /** Letter ids, in teaching order. */
  letters: string[]
  /** Vowel ids, in teaching order. */
  vowels: string[]
  /** Concept ids (concept units only). */
  concepts: string[]
  rare: boolean
  /** Tone rules available after completing this unit. */
  toneRules: ToneRuleLevel
  /** Lesson ids of a unit that isn't built from letters, vowels or concepts (the introduction, Keyboard basics). */
  lessons?: string[]
}

export type LessonKind = 'letter' | 'vowel' | 'concept' | 'keyboard' | 'intro'

/** One lesson of the path: a letter, a vowel, a concept or a keyboard step, within its unit. */
export interface LessonRef {
  /** "<unitId>/<item>", e.g. "set-1/ko_kai". */
  id: string
  unitId: string
  /** The letter, vowel, concept or keyboard-step id. */
  item: string
  kind: LessonKind
}
