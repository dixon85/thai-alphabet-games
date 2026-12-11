/**
 * Usage statistics (Stage 5.5): which parts of the app are used, counted by Umami Cloud without cookies or
 * identifiers. Measures that need time are worked out here, on the device, and sent as a range, so no visitor
 * is followed across visits.
 */

/** A number of days as one of a few ranges, so a report can't single anyone out. */
export function dayRange(days: number): string {
  if (days < 1) return '0'
  if (days < 2) return '1'
  if (days <= 7) return '2-7'
  if (days <= 14) return '8-14'
  if (days <= 30) return '15-30'
  if (days <= 90) return '31-90'
  return '91+'
}

const DAY = 24 * 60 * 60 * 1000

/**
 * The return-visit report, or null: sent once per day that the app is opened after at least a day away, by a
 * learner who has done a lesson. `away`: days since the previous visit; `since`: days since the first lesson.
 */
export function returnVisit(previousVisitAt: number | null, now: number, firstLessonAt: number | null): { away: string, since: string } | null {
  if (previousVisitAt === null || firstLessonAt === null) return null
  const away = Math.floor((now - previousVisitAt) / DAY)
  if (away < 1) return null
  return { away: dayRange(away), since: dayRange(Math.floor((now - firstLessonAt) / DAY)) }
}
