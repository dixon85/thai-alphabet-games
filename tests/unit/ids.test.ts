import { describe, expect, it } from 'vitest'
import { allLessons, countLessonsDone, lessonRenames, units } from '#content/curriculum'
import { letters } from '#content/letters'
import { vowels } from '#content/vowels'
import { LEVELS } from '~/utils/difficulty'
import { typingLessons } from '~/utils/typing'
import saved from './progress-ids.json'

// Progress is recorded against ids: lessons done ('set-1/ko_kai'), set results and carried-over letters (unit
// ids), mastery and attempts (letter and vowel ids), best scores ('typing-dojo:home/easy'). Every learner's
// browser, and every progress file they have saved, holds them. Renaming or removing one would quietly orphan
// that progress, so any id in progress-ids.json must stay.
//
// If a test here fails because an id was renamed or removed on purpose (a curriculum change, say):
//   1. add a migration that maps the old id to the new one, in browser storage and in loaded files
//      (raise schemaVersion: app/utils/progressFile.ts, app/stores/progress.ts);
//   2. then update progress-ids.json.
// New ids are fine: add them to progress-ids.json when you next touch it (the last test says which).

const current = {
  units: units.map(u => u.id),
  lessons: allLessons.map(l => l.id),
  letters: letters.map(l => l.id),
  vowels: vowels.map(v => v.id),
  typingLessons: typingLessons.map(l => l.id),
  levels: [...LEVELS],
}

describe('ids that saved progress refers to', () => {
  for (const kind of Object.keys(saved) as (keyof typeof saved)[]) {
    it(`keeps every ${kind} id`, () => {
      const now = new Set(current[kind])
      // A renamed lesson is read under its new id (content/curriculum.ts: lessonRenames), which must exist.
      const renamed = (id: string) => kind === 'lessons' && !!lessonRenames[id] && now.has(lessonRenames[id]!)
      const missing = saved[kind].filter(id => !now.has(id) && !renamed(id))
      expect(missing, `Renamed or removed ${kind} ids: add an id migration first (see the comment at the top of ids.test.ts)`).toEqual([])
    })
  }

  it('lists every id in use', () => {
    const unlisted = Object.fromEntries(Object.entries(current)
      .map(([kind, ids]) => [kind, ids.filter(id => !(saved[kind as keyof typeof saved] as string[]).includes(id))])
      .filter(([, ids]) => ids.length))
    expect(unlisted, 'New ids: add them to tests/unit/progress-ids.json').toEqual({})
  })

  it('counts only lessons that still exist', () => {
    const at = { accuracy: 1, newItemAccuracy: 1, firstAt: 0, at: 0 }
    expect(countLessonsDone({ [allLessons[0]!.id]: at, 'set-99/gone': at })).toBe(1)
  })
})
