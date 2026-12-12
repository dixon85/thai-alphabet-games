import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { itemsInLessonOrder, lessonsOf, unitById, units } from '#content/curriculum'

// Stage 6.3: a set's items are taught in lesson order (ก อา ข ค ง จ อะ), but the set page listed them letters
// first (ก ข ค ง จ อา อะ). Every list of a unit's items now comes from itemsInLessonOrder, and this guards it.

describe('itemsInLessonOrder', () => {
  it('lists every set item in the order of its lessons', () => {
    for (const unit of units) {
      const lessons = lessonsOf(unit).filter(l => l.kind === 'letter' || l.kind === 'vowel').map(l => l.item)
      expect(itemsInLessonOrder(unit), unit.id).toEqual(lessons)
    }
  })

  it('puts a set\'s long vowel second and its short vowel last', () => {
    expect(itemsInLessonOrder(unitById.get('set-1')!)).toEqual(['ko_kai', 'sara_aa', 'kho_khai', 'kho_khwai', 'ngo_ngu', 'cho_chan', 'sara_a'])
  })

  it('lists nothing for units without letters or vowels', () => {
    expect(itemsInLessonOrder(unitById.get('keyboard')!)).toEqual([])
    expect(itemsInLessonOrder(unitById.get('concept-1')!)).toEqual([])
  })
})

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name)
    return statSync(path).isDirectory() ? sourceFiles(path) : /\.(vue|ts)$/.test(path) ? [path] : []
  })
}

describe('lists shown to the learner', () => {
  // Pages, components and composables show lists; app/utils builds question pools, where order doesn't matter.
  const shown = [...sourceFiles('app/pages'), ...sourceFiles('app/components'), ...sourceFiles('app/composables')]

  it('never join a unit\'s letters and vowels by hand (use itemsInLessonOrder)', () => {
    const joined = shown.flatMap(path => readFileSync(path, 'utf8').split('\n')
      .map((line, i) => ({ line, at: `${path}:${i + 1}` }))
      .filter(({ line }) => /\.letters\b.*\.vowels\b|\.vowels\b.*\.letters\b/.test(line) && /\.map\(|\.\.\./.test(line))
      .map(({ at }) => at))
    expect(joined).toEqual([])
  })

  it('catches a hand-joined list (the check itself works)', () => {
    const old = 'const chars = [...unit.letters.map(id => x(id)), ...unit.vowels.map(id => y(id))]'
    expect(/\.letters\b.*\.vowels\b/.test(old) && /\.map\(|\.\.\./.test(old)).toBe(true)
  })
})
