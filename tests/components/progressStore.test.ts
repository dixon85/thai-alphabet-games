import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import type { Attempt, UnitResult } from '#shared/types/progress'
import { MAX_ATTEMPTS } from '~/utils/progressFile'
import { emptyProgress } from '~/stores/progress'

// Stage 6.1: the progress store on its own (games, lessons and the progress file use it throughout).

const KEY = 'tag:v1:progress'
const saved = () => JSON.parse(localStorage.getItem(KEY) ?? 'null') as { data: ReturnType<typeof emptyProgress> } | null
const result = (unitId: string, at: number): UnitResult => ({ id: `r-${at}`, unitId, accuracy: 1, grade: 'A', items: [], recommendation: 'next', at })
const attempt = (itemId: string, correct: boolean, o: Partial<Attempt> = {}): Attempt => ({
  id: `${itemId}-${Math.random()}`, itemId, game: 'sound-quiz', context: 'freestyle', unitId: null, correct, at: 1000, ...o,
})

beforeEach(() => {
  localStorage.clear()
  useProgressStore().reset()
})
afterEach(() => localStorage.clear())

describe('loading', () => {
  it('loads saved progress, keeping a lesson left part-way', () => {
    const data = { ...emptyProgress(), lessons: { 'set-1/ko_kai': { accuracy: 1, newItemAccuracy: 1, firstAt: 5, at: 5 } }, openLesson: { lessonId: 'set-1/kho_khai', step: 2, at: 6 }, updatedAt: 5 }
    localStorage.setItem(KEY, JSON.stringify({ schemaVersion: 1, data }))
    const progress = useProgressStore()
    const before = progress.hydrated
    progress.load()
    expect(progress.loaded).toBe(true)
    expect(progress.hydrated).toBe(before + 1)
    expect(progress.data.lessons['set-1/ko_kai']?.accuracy).toBe(1)
    expect(progress.data.openLesson).toEqual({ lessonId: 'set-1/kho_khai', step: 2, at: 6 })
  })

  it('sets damaged progress aside rather than using or deleting it', () => {
    localStorage.setItem(KEY, JSON.stringify({ schemaVersion: 1, data: { attempts: 'not a list' } }))
    const progress = useProgressStore()
    progress.load()
    expect(progress.data).toEqual(emptyProgress())
    expect(localStorage.getItem(KEY)).toBeNull()
    expect(Object.keys(localStorage).some(k => k.startsWith('tag:v1:backup:progress:'))).toBe(true)
  })
})

describe('answers', () => {
  it('updates how well items are known, but not from typing games', () => {
    const progress = useProgressStore()
    progress.recordAttempts([])
    expect(progress.data.updatedAt).toBe(0)
    progress.recordAttempts([attempt('ko_kai', true), attempt('kho_khai', false, { game: 'typing-dojo' })])
    expect(progress.data.attempts).toHaveLength(2)
    expect(progress.data.mastery.ko_kai).toBeDefined()
    expect(progress.data.mastery.kho_khai).toBeUndefined()
    expect(progress.data.updatedAt).toBeGreaterThan(0)
  })

  it('takes a placement answer only as a starting point for items not yet known', () => {
    const progress = useProgressStore()
    progress.recordAttempts([attempt('ko_kai', true, { context: 'placement' }), attempt('kho_khai', false, { context: 'placement' })])
    const start = progress.data.mastery.ko_kai
    expect(start).toBeDefined()
    expect(progress.data.mastery.kho_khai).toBeUndefined()
    progress.recordAttempts([attempt('ko_kai', true, { context: 'placement', at: 9999 })])
    expect(progress.data.mastery.ko_kai).toEqual(start)
  })

  it(`keeps the latest ${MAX_ATTEMPTS} answers`, () => {
    const progress = useProgressStore()
    progress.recordAttempts(Array.from({ length: MAX_ATTEMPTS + 3 }, (_, i) => attempt('ko_kai', true, { at: i })))
    expect(progress.data.attempts).toHaveLength(MAX_ATTEMPTS)
    expect(progress.data.attempts[0]!.at).toBe(3)
  })
})

describe('lessons and sets', () => {
  it('keeps a lesson\'s best accuracy and first date, and closes it if it was left open', () => {
    const progress = useProgressStore()
    progress.setOpenLesson({ lessonId: 'set-1/ko_kai', step: 3, at: 1 })
    progress.completeLesson('set-1/ko_kai', 0.9, 1, 100)
    expect(progress.data.openLesson).toBeNull()
    progress.completeLesson('set-1/ko_kai', 0.7, 0.5, 200)
    expect(progress.data.lessons['set-1/ko_kai']).toEqual({ accuracy: 0.9, newItemAccuracy: 1, firstAt: 100, at: 200 })
  })

  it('saves a lesson or set practice left part-way without dating the progress', () => {
    const progress = useProgressStore()
    progress.setOpenLesson({ lessonId: 'set-1/ko_kai', step: 1, at: 1 })
    progress.setOpenPractice({ unitId: 'set-1', game: 1, attempts: [], at: 1 })
    progress.flush()
    expect(saved()?.data.openLesson?.step).toBe(1)
    expect(saved()?.data.openPractice?.game).toBe(1)
    expect(progress.data.updatedAt).toBe(0)
  })

  it('records a set result, replacing that unit\'s carried-over items with the ones it passes on', () => {
    const progress = useProgressStore()
    progress.setOpenPractice({ unitId: 'set-1', game: 2, attempts: [], at: 1 })
    progress.addResult(result('set-1', 1), { unitId: 'set-2', items: ['ko_kai'] })
    expect(progress.data.carryOver).toEqual({ 'set-2': ['ko_kai'] })
    expect(progress.data.openPractice).toBeNull()
    progress.addResult(result('set-2', 2), { unitId: 'set-3', items: [] })
    expect(progress.data.carryOver).toEqual({})
    expect(progress.data.results).toHaveLength(2)
  })

  it('keeps the placement result and the touch-typing answer', () => {
    const progress = useProgressStore()
    progress.setPlacement({ at: 1, startUnitId: 'set-3', knownUnitIds: ['set-1', 'set-2'] })
    progress.setTyping('phone')
    expect(progress.data.placement?.startUnitId).toBe('set-3')
    expect(progress.data.typing).toBe('phone')
    expect(progress.data.updatedAt).toBeGreaterThan(0)
  })
})

describe('bests', () => {
  it('counts fewer moves as better in Memory, and finds the hardest level with a best', () => {
    const progress = useProgressStore()
    expect(progress.recordFreestyle('memory', 'easy', 20)).toBe(true)
    expect(progress.recordFreestyle('memory', 'easy', 24)).toBe(false)
    expect(progress.recordFreestyle('memory', 'easy', 16)).toBe(true)
    expect(progress.hardestBest('memory', ['hard', 'easy'])).toEqual({ level: 'easy', value: 16 })
    expect(progress.hardestBest('memory', ['hard'])).toBeNull()
  })

  it('finds a best by the start of its level (a Typing Dojo lesson)', () => {
    const progress = useProgressStore()
    progress.recordFreestyle('typing-dojo', 'home/easy', 20, 'keys')
    expect(progress.hasBestFor('typing-dojo', 'home/')).toBe(true)
    expect(progress.hasBestFor('typing-dojo', 'top/')).toBe(false)
  })
})

it('puts in combined progress and saves it at once', () => {
  const progress = useProgressStore()
  const before = progress.hydrated
  progress.replace({ ...emptyProgress(), typing: 'yes', updatedAt: 7 })
  expect(progress.hydrated).toBe(before + 1)
  expect(saved()?.data.typing).toBe('yes')
})
