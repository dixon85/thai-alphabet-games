// Progress types used by the stores now and by the sync API from Stage 5.

export type GameId =
  | 'sound-quiz'
  | 'listening-quiz'
  | 'class-sort'
  | 'tone-calculator'
  | 'vowel-match'
  | 'memory'
  | 'typing-dojo'
  | 'letter-rain'

/**
 * Where an answer was given. Grades use set practice only; every context updates how well an item is
 * known (mastery). `warmup` and `review` are the lesson warm-up and "Practise my weakest"; `placement` is
 * the optional check at the start of the path.
 */
export type AttemptContext = 'lesson' | 'practice' | 'freestyle' | 'warmup' | 'review' | 'placement'

export interface Attempt {
  /** Client-generated UUID, so a resend is never counted twice. */
  id: string
  itemId: string
  game: GameId
  context: AttemptContext
  unitId: string | null
  correct: boolean
  /** Epoch milliseconds. */
  at: number
}

export type Grade = 'A' | 'B' | 'C' | 'D' | 'F'

export type Recommendation = 'next' | 'nextWithReview' | 'repeat'

export interface ItemResult {
  itemId: string
  attempts: number
  correct: number
  /** 0–1 */
  accuracy: number
  grade: Grade
  /** The graded game where this item scored lowest. */
  weakestGame: GameId | null
}

export interface UnitResult {
  id: string
  unitId: string
  /** Mean of the item accuracies, 0–1. */
  accuracy: number
  grade: Grade
  items: ItemResult[]
  recommendation: Recommendation
  at: number
}

/**
 * How well one letter or vowel is known. Every answer updates it: a right answer strengthens it and pushes
 * its next review further out (spacing); a wrong one weakens it and makes it due again at once.
 */
export interface Mastery {
  /** 0–1: 0 never right, 1 solid. */
  strength: number
  /** Right answers in a row; sets the review interval. */
  streak: number
  seen: number
  correct: number
  /** Epoch ms of the last answer. */
  lastAt: number
  /** Epoch ms when it should next be asked. */
  dueAt: number
}

export interface LessonRecord {
  /** Best accuracy in this lesson's graded games, 0–1. */
  accuracy: number
  /** Accuracy on the lesson's own new item, 0–1 (the Practise again rule). */
  newItemAccuracy: number
  /** Epoch ms, first and latest completion. */
  firstAt: number
  at: number
}

export interface PlacementResult {
  at: number
  /** The unit suggested as the place to start. */
  startUnitId: string
  /** Units passed in the check ("Checked: you knew these"). */
  knownUnitIds: string[]
}
