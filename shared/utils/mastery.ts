import type { Attempt, Mastery } from '../types/progress'

const MINUTE = 60_000
const DAY = 24 * 60 * MINUTE
/** Review intervals by right answers in a row: 10 minutes, then 1, 3, 7, 16 and 35 days. */
export const INTERVALS = [10 * MINUTE, DAY, 3 * DAY, 7 * DAY, 16 * DAY, 35 * DAY] as const

export const newMastery = (now: number): Mastery => ({ strength: 0, streak: 0, seen: 0, correct: 0, lastAt: now, dueAt: now })

/**
 * Apply one answer. Several answers in the same minute (one lesson round) don't each push the review
 * further out: the interval only grows when the last answer was at least 10 minutes ago, so cramming in
 * one sitting can't schedule a letter weeks ahead. A wrong answer always counts.
 */
export function applyAnswer(m: Mastery | undefined, correct: boolean, now: number): Mastery {
  const prev = m ?? newMastery(now)
  const seen = prev.seen + 1
  if (!correct) {
    return { ...prev, seen, strength: prev.strength * 0.5, streak: 0, lastAt: now, dueAt: now }
  }
  const spaced = prev.seen === 0 || now - prev.lastAt >= INTERVALS[0]
  const streak = spaced ? Math.min(prev.streak + 1, INTERVALS.length) : Math.max(prev.streak, 1)
  const strength = Math.min(1, prev.strength + (1 - prev.strength) * (spaced ? 0.35 : 0.1))
  return { strength, streak, seen, correct: prev.correct + 1, lastAt: now, dueAt: now + INTERVALS[streak - 1]! }
}

/** Mastery for every item in a run of attempts, oldest first. */
export function masteryFrom(attempts: readonly Attempt[], start: Readonly<Record<string, Mastery>> = {}): Record<string, Mastery> {
  const out: Record<string, Mastery> = { ...start }
  for (const a of [...attempts].sort((x, y) => x.at - y.at)) out[a.itemId] = applyAnswer(out[a.itemId], a.correct, a.at)
  return out
}

/** Placement: a right answer counts as known, but only just (it comes back tomorrow). */
export function placementMastery(now: number): Mastery {
  return { strength: 0.4, streak: 1, seen: 1, correct: 1, lastAt: now, dueAt: now + DAY }
}

/** How much an item needs practice: higher first. Overdue items rank above everything else. */
export function needScore(m: Mastery | undefined, now: number): number {
  if (!m || m.seen === 0) return 0.5
  const overdue = now >= m.dueAt ? 1 + Math.min(1, (now - m.dueAt) / (7 * DAY)) : 0
  return overdue + (1 - m.strength)
}

/**
 * Items to practise, most needed first. Unseen items are left out, unless `includeUnseen` (a learned list
 * whose items may not have been answered yet, e.g. letters known from the placement check).
 */
export function weakest(mastery: Readonly<Record<string, Mastery>>, now: number, ids?: readonly string[], includeUnseen = false): string[] {
  const pool = ids ?? Object.keys(mastery)
  return pool
    .filter(id => includeUnseen || (mastery[id]?.seen ?? 0) > 0)
    .sort((a, b) => needScore(mastery[b], now) - needScore(mastery[a], now))
}

/** Weak enough to mark with a dot in the explorers: answered before, and wrong more often than not lately. */
export const isWeak = (m: Mastery | undefined) => !!m && m.seen > 0 && m.strength < 0.35

/**
 * Letters typed wrongly most often lately (Typing Dojo's "Practise my weakest"), from typing answers only:
 * each letter's last 20 key presses, those with at least one mistake, the highest error rate first.
 */
export function typingWeakest(attempts: readonly Attempt[], games: readonly string[] = ['typing-dojo', 'letter-rain']): string[] {
  const recent = new Map<string, boolean[]>()
  for (const a of attempts) {
    if (!games.includes(a.game)) continue
    const list = recent.get(a.itemId) ?? []
    list.push(a.correct)
    if (list.length > 20) list.shift()
    recent.set(a.itemId, list)
  }
  return [...recent]
    .map(([id, list]) => ({ id, rate: list.filter(ok => !ok).length / list.length }))
    .filter(x => x.rate > 0)
    .sort((a, b) => b.rate - a.rate)
    .map(x => x.id)
}
