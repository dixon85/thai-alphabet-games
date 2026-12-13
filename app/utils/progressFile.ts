// The progress file (Stage 5.3): how progress leaves the browser and comes back, on this device or another.
// Pure functions only (no browser APIs), so every rule here is unit-tested.
//
// The file is JSON:
//   { format, appVersion, savedAt, progress: { schemaVersion, data }, settings: { schemaVersion, data } }
// `progress` and `settings` use the same envelope as browser storage (utils/storage.ts). Settings hold the
// personal settings only; device settings (voice, speech speed, keep speakers awake, keyboard layout, the
// dismissed Add to Home Screen, usage statistics) stay on the device. A lesson or set practice left part-way isn't saved: it resumes only where it was left.
import { countLessonsDone, renameLessons } from '#content/curriculum'
import type { Attempt, AttemptContext, GameId, LessonRecord, Mastery, PlacementResult, UnitResult } from '#shared/types/progress'
import type { ProgressData } from '~/stores/progress'
import type { PersonalSettings } from '~/stores/settings'

export const FILE_FORMAT = 'thai-alphabet-progress'
export const PROGRESS_SCHEMA_VERSION = 1
export const SETTINGS_SCHEMA_VERSION = 1
/** Keep the newest attempts only (the same limit as browser storage). */
export const MAX_ATTEMPTS = 5000
/** A real file is a few hundred KB at most; anything far bigger isn't one of ours. */
export const MAX_FILE_BYTES = 5 * 1024 * 1024

/** What the progress file carries of the progress store: everything but the lesson or practice left part-way. */
export type SavedProgress = Omit<ProgressData, 'openLesson' | 'openPractice' | 'freestyleBest'>

export interface ProgressFile {
  format: typeof FILE_FORMAT
  appVersion: string
  /** ISO 8601. */
  savedAt: string
  progress: { schemaVersion: number, data: SavedProgress }
  settings: { schemaVersion: number, data: PersonalSettings }
}

/** The file's name when downloaded or shared: the date makes each save easy to tell apart. */
export function progressFileName(now: Date): string {
  return `thai-alphabet-progress-${now.toISOString().slice(0, 10)}.json`
}

/** The backup file's suggested name: one file, overwritten at each save (Chrome and Edge on computers). */
export const BACKUP_FILE_NAME = 'thai-alphabet-progress.json'

export function buildProgressFile(progress: ProgressData, settings: PersonalSettings, appVersion: string, now: Date): ProgressFile {
  const { openLesson: _l, openPractice: _p, freestyleBest: _f, ...saved } = progress
  return {
    format: FILE_FORMAT,
    appVersion,
    savedAt: now.toISOString(),
    progress: { schemaVersion: PROGRESS_SCHEMA_VERSION, data: saved },
    settings: { schemaVersion: SETTINGS_SCHEMA_VERSION, data: settings },
  }
}

export function serializeProgressFile(file: ProgressFile): string {
  return JSON.stringify(file)
}

// ---------------------------------------------------------------------------------------------------------
// Validation. Browser storage and files both pass through these, so a damaged copy is never taken in.

type Obj = Record<string, unknown>
const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v)
const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v)
const isStr = (v: unknown): v is string => typeof v === 'string'
const isRatio = (v: unknown): v is number => isNum(v) && v >= 0 && v <= 1

const GAMES: readonly GameId[] = ['sound-quiz', 'listening-quiz', 'class-sort', 'tone-calculator', 'vowel-match', 'memory', 'typing-dojo', 'letter-rain']
const CONTEXTS: readonly AttemptContext[] = ['lesson', 'practice', 'freestyle', 'warmup', 'review', 'placement']
const GRADES = ['A', 'B', 'C', 'D', 'F']
const RECOMMENDATIONS = ['next', 'nextWithReview', 'repeat']
const TYPING_ANSWERS = ['yes', 'no', 'phone', 'skipped']

function isAttempt(v: unknown): v is Attempt {
  return isObj(v) && isStr(v.id) && isStr(v.itemId) && GAMES.includes(v.game as GameId) && CONTEXTS.includes(v.context as AttemptContext)
    && (v.unitId === null || isStr(v.unitId)) && typeof v.correct === 'boolean' && isNum(v.at)
}

function isMastery(v: unknown): v is Mastery {
  return isObj(v) && isRatio(v.strength) && isNum(v.streak) && isNum(v.seen) && isNum(v.correct) && isNum(v.lastAt) && isNum(v.dueAt)
}

function isLessonRecord(v: unknown): v is LessonRecord {
  return isObj(v) && isRatio(v.accuracy) && isRatio(v.newItemAccuracy) && isNum(v.firstAt) && isNum(v.at)
}

function isUnitResult(v: unknown): v is UnitResult {
  return isObj(v) && isStr(v.id) && isStr(v.unitId) && isRatio(v.accuracy) && GRADES.includes(v.grade as string)
    && RECOMMENDATIONS.includes(v.recommendation as string) && isNum(v.at) && Array.isArray(v.items)
    && v.items.every(i => isObj(i) && isStr(i.itemId) && isNum(i.attempts) && isNum(i.correct) && isRatio(i.accuracy)
      && GRADES.includes(i.grade as string) && (i.weakestGame === null || GAMES.includes(i.weakestGame as GameId)))
}

function isPlacement(v: unknown): v is PlacementResult {
  return isObj(v) && isNum(v.at) && isStr(v.startUnitId) && Array.isArray(v.knownUnitIds) && v.knownUnitIds.every(isStr)
}

const isRecordOf = <T>(v: unknown, check: (x: unknown) => x is T): v is Record<string, T> => isObj(v) && Object.values(v).every(check)

/**
 * The saved part of the progress store, checked field by field; null if anything is the wrong shape. Fields
 * added in later versions are optional here and filled with their empty value.
 */
export function validateSavedProgress(v: unknown): SavedProgress | null {
  if (!isObj(v)) return null
  const bests = v.bests ?? {}
  const carryOver = v.carryOver ?? {}
  const ok = isRecordOf(bests, isNum)
    && Array.isArray(v.attempts) && v.attempts.every(isAttempt)
    && isRecordOf(v.lessons, isLessonRecord)
    && Array.isArray(v.results) && v.results.every(isUnitResult)
    && isRecordOf(v.mastery, isMastery)
    && (v.placement === null || v.placement === undefined || isPlacement(v.placement))
    && (v.typing === null || v.typing === undefined || TYPING_ANSWERS.includes(v.typing as string))
    && isObj(carryOver) && Object.values(carryOver).every(a => Array.isArray(a) && a.every(isStr))
    && (v.updatedAt === undefined || isNum(v.updatedAt))
  if (!ok) return null
  return {
    bests: bests as Record<string, number>,
    attempts: v.attempts as Attempt[],
    lessons: renameLessons(v.lessons as Record<string, LessonRecord>),
    results: v.results as UnitResult[],
    mastery: v.mastery as Record<string, Mastery>,
    placement: (v.placement ?? null) as PlacementResult | null,
    typing: (v.typing ?? null) as SavedProgress['typing'],
    carryOver: carryOver as Record<string, string[]>,
    updatedAt: (v.updatedAt ?? 0) as number,
  }
}

const THEMES = ['system', 'light', 'dark']
const MOTIONS = ['system', 'reduce', 'full']

/** The personal settings, keeping each one that has the right type; the rest stay as they are in the browser. */
export function validatePersonalSettings(v: unknown): Partial<PersonalSettings> | null {
  if (!isObj(v)) return null
  const out: Partial<PersonalSettings> = {}
  if (typeof v.showRomanisation === 'boolean') out.showRomanisation = v.showRomanisation
  if (typeof v.listeningQuiz === 'boolean') out.listeningQuiz = v.listeningQuiz
  if (typeof v.keyboardShortcuts === 'boolean') out.keyboardShortcuts = v.keyboardShortcuts
  if (THEMES.includes(v.theme as string)) out.theme = v.theme as PersonalSettings['theme']
  if (MOTIONS.includes(v.motion as string)) out.motion = v.motion as PersonalSettings['motion']
  if (Array.isArray(v.seenTips) && v.seenTips.every(isStr)) out.seenTips = v.seenTips
  if (isObj(v.gameOptions) && Object.values(v.gameOptions).every(o => isObj(o) && Object.values(o).every(x => ['string', 'number', 'boolean'].includes(typeof x)))) {
    out.gameOptions = v.gameOptions as PersonalSettings['gameOptions']
  }
  if (isNum(v.personalUpdatedAt)) out.personalUpdatedAt = v.personalUpdatedAt
  return out
}

export type ParseResult =
  | { ok: true, file: { appVersion: string, savedAt: number, progress: SavedProgress, settings: Partial<PersonalSettings> } }
  | { ok: false, reason: 'damaged' | 'newer' }

/**
 * Reads a file's text. 'newer' = saved by a newer version of the app (its data may hold things this version
 * doesn't understand, so it isn't loaded); 'damaged' = not a progress file, or not readable. Version 1 is the
 * first, so there is nothing to migrate yet; an older schemaVersion would be upgraded here before validation.
 */
export function parseProgressFile(text: string): ParseResult {
  if (text.length > MAX_FILE_BYTES) return { ok: false, reason: 'damaged' }
  let raw: unknown
  try {
    raw = JSON.parse(text)
  }
  catch {
    return { ok: false, reason: 'damaged' }
  }
  if (!isObj(raw) || raw.format !== FILE_FORMAT || !isObj(raw.progress) || !isObj(raw.settings)) return { ok: false, reason: 'damaged' }
  const pv = raw.progress.schemaVersion
  const sv = raw.settings.schemaVersion
  if (!isNum(pv) || !isNum(sv) || pv < 1 || sv < 1) return { ok: false, reason: 'damaged' }
  if (pv > PROGRESS_SCHEMA_VERSION || sv > SETTINGS_SCHEMA_VERSION) return { ok: false, reason: 'newer' }
  const progress = validateSavedProgress(raw.progress.data)
  const settings = validatePersonalSettings(raw.settings.data)
  const savedAt = isStr(raw.savedAt) ? Date.parse(raw.savedAt) : Number.NaN
  if (!progress || !settings || Number.isNaN(savedAt)) return { ok: false, reason: 'damaged' }
  return { ok: true, file: { appVersion: isStr(raw.appVersion) ? raw.appVersion : '', savedAt, progress, settings } }
}

// ---------------------------------------------------------------------------------------------------------
// Combining (Technical tab → Persistence → Combining progress). Nothing is lost either way.

/** Games where a lower result is the better one (fewest moves). */
const LOWER_IS_BETTER_PREFIXES = ['memory:']

/** The progress after loading a file into a browser that already has some. */
export function mergeProgress(browser: ProgressData, file: SavedProgress): ProgressData {
  // Attempts: every one from both, once each (ids are UUIDs), oldest first, newest kept.
  const attempts = new Map<string, Attempt>()
  for (const a of [...browser.attempts, ...file.attempts]) attempts.set(a.id, a)
  const allAttempts = [...attempts.values()].sort((a, b) => a.at - b.at).slice(-MAX_ATTEMPTS)

  // Lessons: in either, with the best accuracies, the first completion and the latest.
  const lessons: Record<string, LessonRecord> = { ...browser.lessons }
  for (const [id, f] of Object.entries(file.lessons)) {
    const b = lessons[id]
    lessons[id] = b
      ? { accuracy: Math.max(b.accuracy, f.accuracy), newItemAccuracy: Math.max(b.newItemAccuracy, f.newItemAccuracy), firstAt: Math.min(b.firstAt, f.firstAt), at: Math.max(b.at, f.at) }
      : f
  }

  // Set results: all of them (the best per unit counts), once each, in time order.
  const results = new Map<string, UnitResult>()
  for (const r of [...browser.results, ...file.results]) results.set(r.id, r)

  // Freestyle bests: the better of the two.
  const bests = { ...browser.bests }
  for (const [key, value] of Object.entries(file.bests)) {
    const current = bests[key]
    const lower = LOWER_IS_BETTER_PREFIXES.some(p => key.startsWith(p))
    if (current === undefined || (lower ? value < current : value > current)) bests[key] = value
  }

  // Mastery: the copy answered most recently.
  const mastery = { ...browser.mastery }
  for (const [id, m] of Object.entries(file.mastery)) {
    const current = mastery[id]
    if (!current || m.lastAt > current.lastAt) mastery[id] = m
  }

  // One answer each: the newer copy, so an older file doesn't undo a later choice.
  const fileNewer = file.updatedAt > browser.updatedAt
  const placement = !browser.placement ? file.placement : !file.placement ? browser.placement : (file.placement.at > browser.placement.at ? file.placement : browser.placement)
  const typing = (fileNewer ? file.typing ?? browser.typing : browser.typing ?? file.typing)
  const carryOver = fileNewer && Object.keys(file.carryOver).length ? file.carryOver : (Object.keys(browser.carryOver).length ? browser.carryOver : file.carryOver)

  return {
    ...browser,
    attempts: allAttempts,
    lessons,
    results: [...results.values()].sort((a, b) => a.at - b.at),
    bests,
    mastery,
    placement,
    typing,
    carryOver,
    updatedAt: Math.max(browser.updatedAt, file.updatedAt),
    // A lesson or set practice left part-way stays as it is in this browser.
    openLesson: browser.openLesson,
    openPractice: browser.openPractice,
  }
}

/** Personal settings: the file's, if they were changed more recently than this browser's. */
export function mergePersonalSettings(browser: PersonalSettings, file: Partial<PersonalSettings>): PersonalSettings {
  return (file.personalUpdatedAt ?? 0) > browser.personalUpdatedAt ? { ...browser, ...file } : browser
}

// ---------------------------------------------------------------------------------------------------------

/** What a file (or the browser) holds, for the "before you load" summary. */
export interface ProgressSummary {
  lessons: number
  sets: number
  lastStudied: number | null
}

export function summarize(progress: Pick<SavedProgress, 'lessons' | 'results'>): ProgressSummary {
  const times = Object.values(progress.lessons).map(l => l.at)
  return {
    lessons: countLessonsDone(progress.lessons),
    sets: new Set(progress.results.map(r => r.unitId)).size,
    lastStudied: times.length ? Math.max(...times) : null,
  }
}

/** True when the browser holds progress the last saved file doesn't (or nothing has been saved yet). */
export function hasUnsavedProgress(progress: Pick<ProgressData, 'updatedAt' | 'lessons' | 'attempts'>, lastSavedAt: number | null): boolean {
  const hasAny = Object.keys(progress.lessons).length > 0 || progress.attempts.length > 0
  if (!hasAny) return false
  return lastSavedAt === null || progress.updatedAt > lastSavedAt
}
