import type { Attempt, GameId, Grade, ItemResult, Recommendation } from '../types/progress'

/** Games that count towards grades. Memory and Letter Rain are played in set practice but not graded. */
export const GRADED_GAMES: readonly GameId[] = [
  'sound-quiz',
  'listening-quiz',
  'class-sort',
  'tone-calculator',
  'vowel-match',
  'typing-dojo',
]

export function gradeFor(accuracy: number): Grade {
  if (accuracy >= 0.9) return 'A'
  if (accuracy >= 0.8) return 'B'
  if (accuracy >= 0.7) return 'C'
  if (accuracy >= 0.6) return 'D'
  return 'F'
}

export function recommendationFor(accuracy: number): Recommendation {
  if (accuracy >= 0.85) return 'next'
  if (accuracy >= 0.7) return 'nextWithReview'
  return 'repeat'
}

/** Per-item accuracy across graded games. Only first attempts are recorded, so every attempt counts once. */
export function itemResults(attempts: readonly Attempt[]): ItemResult[] {
  const byItem = new Map<string, Attempt[]>()
  for (const a of attempts) {
    if (!GRADED_GAMES.includes(a.game)) continue
    const list = byItem.get(a.itemId)
    if (list) list.push(a)
    else byItem.set(a.itemId, [a])
  }

  return [...byItem.entries()].map(([itemId, list]) => {
    const correct = list.filter(a => a.correct).length
    const accuracy = correct / list.length
    return {
      itemId,
      attempts: list.length,
      correct,
      accuracy,
      grade: gradeFor(accuracy),
      weakestGame: weakestGame(list),
    }
  })
}

function weakestGame(list: readonly Attempt[]): GameId | null {
  const byGame = new Map<GameId, { correct: number, total: number }>()
  for (const a of list) {
    const s = byGame.get(a.game) ?? { correct: 0, total: 0 }
    s.total += 1
    if (a.correct) s.correct += 1
    byGame.set(a.game, s)
  }
  let worst: GameId | null = null
  let worstAcc = Infinity
  for (const [game, s] of byGame) {
    const acc = s.correct / s.total
    if (acc < worstAcc) {
      worst = game
      worstAcc = acc
    }
  }
  return worst
}

/** Set accuracy = mean of item accuracies, so each item weighs the same however often it appeared. */
export function setAccuracy(items: readonly ItemResult[]): number {
  if (items.length === 0) return 0
  return items.reduce((sum, i) => sum + i.accuracy, 0) / items.length
}
