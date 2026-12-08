import { describe, expect, it } from 'vitest'
import type { Attempt, Mastery, UnitResult } from '#shared/types/progress'
import type { ProgressData } from '~/stores/progress'
import type { PersonalSettings } from '~/stores/settings'
import { isSafariTab } from '~/utils/platform'
import {
  buildProgressFile, FILE_FORMAT, hasUnsavedProgress, MAX_ATTEMPTS, mergePersonalSettings, mergeProgress, parseProgressFile,
  progressFileName, serializeProgressFile, summarize, validateSavedProgress, type SavedProgress,
} from '~/utils/progressFile'
import { timeAgo } from '~/utils/relativeTime'

const DAY = 86_400_000
const T0 = Date.UTC(2026, 11, 1)

const attempt = (id: string, at: number, extra: Partial<Attempt> = {}): Attempt =>
  ({ id, itemId: 'ko_kai', game: 'sound-quiz', context: 'lesson', unitId: 'set-1', correct: true, at, ...extra })
const mastery = (lastAt: number, strength = 0.5): Mastery => ({ strength, streak: 1, seen: 1, correct: 1, lastAt, dueAt: lastAt + DAY })
const result = (id: string, unitId: string, at: number): UnitResult =>
  ({ id, unitId, accuracy: 0.9, grade: 'A', items: [{ itemId: 'ko_kai', attempts: 3, correct: 3, accuracy: 1, grade: 'A', weakestGame: null }], recommendation: 'next', at })

function progress(extra: Partial<ProgressData> = {}): ProgressData {
  return {
    bests: {}, attempts: [], lessons: {}, results: [], mastery: {}, placement: null, typing: null, openLesson: null, openPractice: null,
    carryOver: {}, updatedAt: 0, ...extra,
  }
}

const personal: PersonalSettings = {
  showRomanisation: true, motion: 'system', theme: 'system', listeningQuiz: true, gameOptions: {}, seenTips: [], personalUpdatedAt: 0,
}

/** A browser with a set done, a lesson left part-way, and some of everything. */
const sample = progress({
  bests: { 'memory:easy': 20, 'sound-quiz:medium': 8 },
  attempts: [attempt('a1', T0), attempt('a2', T0 + 1000, { correct: false, game: 'class-sort', context: 'practice' })],
  lessons: { 'set-1/ko_kai': { accuracy: 0.8, newItemAccuracy: 0.9, firstAt: T0, at: T0 } },
  results: [result('r1', 'set-1', T0 + 2000)],
  mastery: { ko_kai: mastery(T0) },
  placement: { at: T0, startUnitId: 'set-2', knownUnitIds: ['set-1'] },
  typing: 'yes',
  carryOver: { 'set-2': ['ko_kai'] },
  openLesson: { lessonId: 'set-2/cho_ching', step: 3, at: T0 },
  updatedAt: T0 + 2000,
})

describe('the progress file', () => {
  it('names each save by its date', () => {
    expect(progressFileName(new Date(T0))).toBe('thai-alphabet-progress-2026-12-01.json')
  })

  it('loads back to the same progress and personal settings', () => {
    const text = serializeProgressFile(buildProgressFile(sample, { ...personal, theme: 'dark' }, '0.1.0', new Date(T0 + 5000)))
    const parsed = parseProgressFile(text)
    expect(parsed.ok).toBe(true)
    if (!parsed.ok) return
    const { openLesson: _l, openPractice: _p, ...saved } = sample
    expect(parsed.file.progress).toEqual(saved)
    expect(parsed.file.settings).toMatchObject({ theme: 'dark' })
    expect(parsed.file.savedAt).toBe(T0 + 5000)
    expect(parsed.file.appVersion).toBe('0.1.0')
  })

  it('leaves out the lesson left part-way and the device settings', () => {
    const file = buildProgressFile(sample, personal, '0.1.0', new Date(T0))
    expect(file.progress.data).not.toHaveProperty('openLesson')
    expect(file.progress.data).not.toHaveProperty('openPractice')
    expect(file.settings.data).not.toHaveProperty('voiceName')
    expect(file.format).toBe(FILE_FORMAT)
  })

  it('refuses a file from a newer version of the app', () => {
    const file = buildProgressFile(sample, personal, '9.0.0', new Date(T0))
    expect(parseProgressFile(JSON.stringify({ ...file, progress: { ...file.progress, schemaVersion: 2 } }))).toEqual({ ok: false, reason: 'newer' })
    expect(parseProgressFile(JSON.stringify({ ...file, settings: { ...file.settings, schemaVersion: 2 } }))).toEqual({ ok: false, reason: 'newer' })
  })

  it('refuses anything that isn\'t a sound progress file', () => {
    const good = buildProgressFile(sample, personal, '0.1.0', new Date(T0))
    const bad = [
      'not json',
      '{"format":"something-else"}',
      JSON.stringify({ ...good, format: 'x' }),
      JSON.stringify({ ...good, savedAt: 'yesterday' }),
      JSON.stringify({ ...good, progress: { schemaVersion: 1, data: { ...good.progress.data, lessons: { a: { accuracy: 2 } } } } }),
      JSON.stringify({ ...good, progress: { schemaVersion: 1, data: { ...good.progress.data, attempts: [{ id: 'x' }] } } }),
      JSON.stringify({ ...good, progress: { schemaVersion: 0, data: good.progress.data } }),
      'x'.repeat(6 * 1024 * 1024),
    ]
    for (const text of bad) expect(parseProgressFile(text), text.slice(0, 40)).toEqual({ ok: false, reason: 'damaged' })
  })

  it('takes stored progress from before 5.3, which has no updatedAt', () => {
    const { updatedAt: _u, ...old } = sample
    expect(validateSavedProgress(old)?.updatedAt).toBe(0)
    expect(validateSavedProgress({ ...old, bests: undefined, carryOver: undefined })).toMatchObject({ bests: {}, carryOver: {} })
  })

  it('keeps only well-typed personal settings', () => {
    const file = buildProgressFile(sample, personal, '0.1.0', new Date(T0))
    const text = JSON.stringify({ ...file, settings: { schemaVersion: 1, data: { theme: 'purple', showRomanisation: false, voiceName: 'x' } } })
    const parsed = parseProgressFile(text)
    expect(parsed.ok && parsed.file.settings).toEqual({ showRomanisation: false })
  })
})

describe('combining a file with the browser', () => {
  const file = (extra: Partial<SavedProgress>): SavedProgress => {
    const { openLesson: _l, openPractice: _p, ...saved } = progress(extra)
    return saved
  }

  it('keeps every attempt once, in time order', () => {
    const merged = mergeProgress(sample, file({ attempts: [attempt('a1', T0), attempt('b1', T0 - 1000)] }))
    expect(merged.attempts.map(a => a.id)).toEqual(['b1', 'a1', 'a2'])
  })

  it('keeps the newest attempts when there are too many', () => {
    const many = Array.from({ length: MAX_ATTEMPTS }, (_, i) => attempt(`f${i}`, T0 - DAY + i))
    const merged = mergeProgress(sample, file({ attempts: many }))
    expect(merged.attempts).toHaveLength(MAX_ATTEMPTS)
    expect(merged.attempts.at(-1)!.id).toBe('a2')
  })

  it('joins lessons, with the best accuracy, the first completion and the latest', () => {
    const merged = mergeProgress(sample, file({
      lessons: {
        'set-1/ko_kai': { accuracy: 0.95, newItemAccuracy: 0.5, firstAt: T0 - DAY, at: T0 - DAY },
        'set-1/kho_khai': { accuracy: 0.7, newItemAccuracy: 0.7, firstAt: T0, at: T0 },
      },
    }))
    expect(merged.lessons['set-1/ko_kai']).toEqual({ accuracy: 0.95, newItemAccuracy: 0.9, firstAt: T0 - DAY, at: T0 })
    expect(Object.keys(merged.lessons)).toHaveLength(2)
  })

  it('keeps every set result once', () => {
    const merged = mergeProgress(sample, file({ results: [result('r1', 'set-1', T0 + 2000), result('r0', 'set-1', T0 - DAY)] }))
    expect(merged.results.map(r => r.id)).toEqual(['r0', 'r1'])
  })

  it('keeps the better freestyle best: higher scores, fewer Memory moves', () => {
    const merged = mergeProgress(sample, file({ bests: { 'memory:easy': 18, 'sound-quiz:medium': 6, 'letter-rain:easy:keys': 40 } }))
    expect(merged.bests).toEqual({ 'memory:easy': 18, 'sound-quiz:medium': 8, 'letter-rain:easy:keys': 40 })
  })

  it('keeps the most recently answered mastery for each item', () => {
    const merged = mergeProgress(sample, file({ mastery: { ko_kai: mastery(T0 - DAY, 0.9), kho_khai: mastery(T0) } }))
    expect(merged.mastery.ko_kai!.lastAt).toBe(T0)
    expect(merged.mastery.kho_khai).toBeDefined()
  })

  it('keeps the newer placement, typing answer and carried-over items', () => {
    const older = mergeProgress(sample, file({ placement: { at: T0 - DAY, startUnitId: 'set-1', knownUnitIds: [] }, typing: 'no', carryOver: { 'set-3': ['x'] }, updatedAt: T0 - DAY }))
    expect(older.placement!.startUnitId).toBe('set-2')
    expect(older.typing).toBe('yes')
    expect(older.carryOver).toEqual({ 'set-2': ['ko_kai'] })

    const newer = mergeProgress(sample, file({ placement: { at: T0 + DAY, startUnitId: 'set-4', knownUnitIds: [] }, typing: 'no', carryOver: { 'set-3': ['x'] }, updatedAt: T0 + DAY }))
    expect(newer.placement!.startUnitId).toBe('set-4')
    expect(newer.typing).toBe('no')
    expect(newer.carryOver).toEqual({ 'set-3': ['x'] })
    expect(newer.updatedAt).toBe(T0 + DAY)
  })

  it('fills an empty browser from the file, and keeps the lesson left part-way', () => {
    const fresh = mergeProgress(progress(), file({ ...sample }))
    expect(fresh.lessons).toEqual(sample.lessons)
    expect(fresh.typing).toBe('yes')
    expect(fresh.placement).toEqual(sample.placement)
    expect(mergeProgress(sample, file({})).openLesson).toEqual(sample.openLesson)
  })

  it('loading the same file twice changes nothing more', () => {
    const f = file({ ...sample, attempts: [attempt('z', T0 + 9)], updatedAt: T0 + 9 })
    const once = mergeProgress(sample, f)
    expect(mergeProgress(once, f)).toEqual(once)
  })

  it('takes the file\'s personal settings only if they changed more recently', () => {
    const browser = { ...personal, theme: 'light' as const, personalUpdatedAt: T0 }
    expect(mergePersonalSettings(browser, { theme: 'dark', personalUpdatedAt: T0 - 1 }).theme).toBe('light')
    expect(mergePersonalSettings(browser, { theme: 'dark', personalUpdatedAt: T0 + 1 }).theme).toBe('dark')
  })
})

describe('reminders', () => {
  it('counts what a file holds', () => {
    expect(summarize(sample)).toEqual({ lessons: 1, sets: 1, lastStudied: T0 })
  })

  it('knows when there is progress the last file lacks', () => {
    expect(hasUnsavedProgress(progress(), null)).toBe(false)
    expect(hasUnsavedProgress(sample, null)).toBe(true)
    expect(hasUnsavedProgress(sample, sample.updatedAt)).toBe(false)
    expect(hasUnsavedProgress(sample, sample.updatedAt - 1)).toBe(true)
  })

  it('says how long ago, in words', () => {
    expect(timeAgo(T0, T0 + 30_000, 'en-GB', 'just now')).toBe('just now')
    expect(timeAgo(T0, T0 + 5 * 60_000, 'en-GB', 'just now')).toBe('5 minutes ago')
    expect(timeAgo(T0, T0 + 3 * 3_600_000, 'en-GB', 'just now')).toBe('3 hours ago')
    expect(timeAgo(T0, T0 + DAY, 'en-GB', 'just now')).toBe('yesterday')
    expect(timeAgo(T0, T0 + 4 * DAY, 'en-GB', 'just now')).toBe('4 days ago')
  })

  it('finds Safari on iPhone and iPad in a tab, and nothing else', () => {
    const iphone = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1'
    const ipad = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15'
    const chromeIos = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/131.0 Mobile/15E148 Safari/604.1'
    expect(isSafariTab(iphone, 5, false)).toBe(true)
    expect(isSafariTab(ipad, 5, false)).toBe(true)
    expect(isSafariTab(ipad, 0, false)).toBe(false)
    expect(isSafariTab(iphone, 5, true)).toBe(false)
    expect(isSafariTab(chromeIos, 5, false)).toBe(false)
  })
})
