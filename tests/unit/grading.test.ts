import { describe, expect, it } from 'vitest'
import type { Attempt, GameId } from '#shared/types/progress'
import { gradeFor, itemResults, recommendationFor, setAccuracy } from '#shared/utils/grading'

let n = 0
function attempt(itemId: string, game: GameId, correct: boolean): Attempt {
  n += 1
  return { id: `a${n}`, itemId, game, context: 'practice', unitId: 'set-1', correct, at: n }
}

describe('gradeFor', () => {
  it.each([
    [1, 'A'], [0.9, 'A'], [0.89, 'B'], [0.8, 'B'], [0.79, 'C'], [0.7, 'C'], [0.69, 'D'], [0.6, 'D'], [0.59, 'F'], [0, 'F'],
  ])('%s → %s', (acc, grade) => {
    expect(gradeFor(acc)).toBe(grade)
  })
})

describe('recommendationFor', () => {
  it('recommends moving on at 85% and above, review between 70% and 84%, repeat below 70%', () => {
    expect(recommendationFor(0.85)).toBe('next')
    expect(recommendationFor(0.849)).toBe('nextWithReview')
    expect(recommendationFor(0.7)).toBe('nextWithReview')
    expect(recommendationFor(0.699)).toBe('repeat')
  })
})

describe('itemResults', () => {
  it('ignores ungraded games (Memory, Letter Rain)', () => {
    const results = itemResults([
      attempt('ko_kai', 'memory', false),
      attempt('ko_kai', 'letter-rain', false),
      attempt('ko_kai', 'sound-quiz', true),
    ])
    expect(results).toHaveLength(1)
    expect(results[0]).toMatchObject({ itemId: 'ko_kai', attempts: 1, correct: 1, accuracy: 1, grade: 'A' })
  })

  it('finds the weakest game for an item', () => {
    const results = itemResults([
      attempt('ko_kai', 'sound-quiz', true),
      attempt('ko_kai', 'sound-quiz', true),
      attempt('ko_kai', 'listening-quiz', false),
      attempt('ko_kai', 'listening-quiz', true),
    ])
    expect(results[0]?.weakestGame).toBe('listening-quiz')
    expect(results[0]?.accuracy).toBe(0.75)
  })
})

describe('setAccuracy', () => {
  it('weights each item equally, however many attempts it had', () => {
    const results = itemResults([
      attempt('a', 'sound-quiz', true), // a: 1/1
      attempt('b', 'sound-quiz', false), // b: 0/3
      attempt('b', 'sound-quiz', false),
      attempt('b', 'sound-quiz', false),
    ])
    expect(setAccuracy(results)).toBe(0.5)
  })
  it('is 0 with no items', () => {
    expect(setAccuracy([])).toBe(0)
  })
})
