import { describe, expect, it } from 'vitest'
import type { Mastery } from '#shared/types/progress'
import { allLessons, lessonById, lessonsOf, unitById } from '#content/curriculum'
import { applyAnswer, INTERVALS, isWeak, masteryFrom, needScore, typingWeakest, weakest } from '#shared/utils/mastery'
import { carryOverItems, findKeyDrill, finishedSetToday, learnedItems, lessonSteps, lookAlikesOf, nextStep, placementQuestions, placementResult, practiceGames, practiceTypingText, resumeStep, tipCardLessons, typeableWords, unitStatus, warmupItems, type PathState } from '~/utils/lessonPlan'
import { quickQuestion, repeatQuestions } from '~/utils/quickQuiz'
import { noRepeats } from '~/utils/syllableDrill'
import { seeded } from '~/utils/random'

const DAY = 86_400_000
const now = 1_800_000_000_000

describe('mastery', () => {
  it('spaces reviews out as right answers build up, and resets on a mistake', () => {
    let m = applyAnswer(undefined, true, now)
    expect(m.dueAt - now).toBe(INTERVALS[0])
    m = applyAnswer(m, true, now + DAY)
    expect(m.streak).toBe(2)
    expect(m.dueAt - (now + DAY)).toBe(INTERVALS[1])
    const wrong = applyAnswer(m, false, now + 2 * DAY)
    expect(wrong.streak).toBe(0)
    expect(wrong.dueAt).toBe(now + 2 * DAY)
    expect(wrong.strength).toBeLessThan(m.strength)
  })
  it('does not schedule weeks ahead from answers crammed into one sitting', () => {
    let m: Mastery | undefined
    for (let i = 0; i < 10; i++) m = applyAnswer(m, true, now + i * 1000)
    expect(m!.streak).toBe(1)
    expect(m!.dueAt - now).toBeLessThan(DAY)
  })
  it('ranks overdue and weak items first, and leaves out unseen ones', () => {
    const ms: Record<string, Mastery> = masteryFrom([
      { id: '1', itemId: 'ko_kai', game: 'sound-quiz', context: 'lesson', unitId: null, correct: false, at: now },
      { id: '2', itemId: 'kho_khai', game: 'sound-quiz', context: 'lesson', unitId: null, correct: true, at: now },
    ])
    expect(weakest(ms, now + 60_000, ['ko_kai', 'kho_khai', 'ngo_ngu'])).toEqual(['ko_kai', 'kho_khai'])
    expect(needScore(ms.ko_kai, now)).toBeGreaterThan(needScore(ms.kho_khai, now))
    expect(isWeak(ms.ko_kai)).toBe(true)
    expect(isWeak(ms.kho_khai)).toBe(false)
  })
})

describe('lessons', () => {
  it('has no warm-up before the first letter, and one after it', () => {
    expect(warmupItems(lessonById.get('set-1/ko_kai')!, {}, now)).toEqual([])
    expect(warmupItems(lessonById.get('set-1/sara_aa')!, {}, now)).toEqual(['ko_kai'])
  })
  it('puts a taught look-alike of the new letter in the warm-up', () => {
    // ต is in Set 3 after ด; ด and ต are look-alikes.
    for (let seed = 1; seed < 6; seed++) expect(warmupItems(lessonById.get('set-3/to_tao')!, {}, now, 5, seeded(seed))).toContain('do_dek')
    expect(lookAlikesOf('sara_aa')).toEqual(['sara_a'])
  })
  it('reviews only learned items, and asks fewer questions while few letters are known', () => {
    const lesson = lessonById.get('set-1/kho_khai')!
    expect(warmupItems(lesson, {}, now, 5, Math.random, new Set())).toEqual([])
    expect(warmupItems(lesson, {}, now, 5, Math.random, new Set(['ko_kai']))).toEqual(['ko_kai'])
    expect(learnedItems({ 'set-1/ko_kai': { accuracy: 1, newItemAccuracy: 1, firstAt: now, at: now } }, { at: now, startUnitId: 'set-3', knownUnitIds: ['set-2'] }).has('cho_ching')).toBe(true)
    const first = lessonSteps(lessonById.get('set-1/ko_kai')!, { mastery: {}, learned: new Set(), now, listening: false })
    expect(first.find(s => s.kind === 'game' && s.game === 'sound-quiz')).toMatchObject({ props: { count: 3, direction: 'mixed' } })
    // Class Sort asks the first letter once: with nothing to mix in, more would only repeat it.
    expect(first.find(s => s.kind === 'game' && s.game === 'class-sort')).toMatchObject({ props: { count: 1 } })
    const second = lessonSteps(lessonById.get('set-1/kho_khai')!, { mastery: {}, learned: new Set(['ko_kai']), now, listening: false })
    expect(second.find(s => s.kind === 'game' && s.game === 'class-sort')).toMatchObject({ props: { count: 4 } })
  })
  it('asks once, not three times, when a lesson game has only the new item (Stage 6.3)', () => {
    const first = lessonSteps(lessonById.get('set-1/ko_kai')!, { mastery: {}, learned: new Set(), now, listening: true })
    expect(first.find(s => s.kind === 'game' && s.game === 'listening-quiz')).toMatchObject({ props: { count: 1 } })
    const second = lessonSteps(lessonById.get('set-1/kho_khai')!, { mastery: {}, learned: new Set(['ko_kai']), now, listening: true })
    expect(second.find(s => s.kind === 'game' && s.game === 'listening-quiz')).toMatchObject({ props: { count: 4 } })
    const vowel = lessonSteps(lessonById.get('set-1/sara_aa')!, { mastery: {}, learned: new Set(['ko_kai']), now, listening: false })
    expect(vowel.find(s => s.kind === 'game' && s.game === 'vowel-match')).toMatchObject({ props: { count: 1 } })
    const short = lessonSteps(lessonById.get('set-1/sara_a')!, { mastery: {}, learned: new Set(['ko_kai', 'sara_aa']), now, listening: false })
    expect(short.find(s => s.kind === 'game' && s.game === 'vowel-match')).toMatchObject({ props: { count: 4 } })
  })
  it('plans a letter lesson as warm-up, card, games, find the key, complete', () => {
    const steps = lessonSteps(lessonById.get('set-1/kho_khai')!, { mastery: {}, now, listening: true })
    expect(steps.map(s => s.kind === 'game' ? s.game : s.kind)).toEqual(['warmup', 'card', 'sound-quiz', 'listening-quiz', 'class-sort', 'findKey', 'complete'])
    const quiet = lessonSteps(lessonById.get('set-1/kho_khai')!, { mastery: {}, now, listening: false })
    expect(quiet.some(s => s.kind === 'game' && s.game === 'listening-quiz')).toBe(false)
  })
  it('adds the Tone Calculator only once tone rules are taught, with taught letters only', () => {
    const early = lessonSteps(lessonById.get('set-5/mo_ma')!, { mastery: {}, now, listening: false })
    expect(early.some(s => s.kind === 'game' && s.game === 'tone-calculator')).toBe(false)
    const later = lessonSteps(lessonById.get('set-6/lo_ling')!, { mastery: {}, now, listening: false })
    const tone = later.find(s => s.kind === 'game' && s.game === 'tone-calculator')
    expect(tone).toBeDefined()
    expect((tone as { props: { level: number } }).props.level).toBe(1)
  })
  it('gives vowel lessons the vowel games and a short/long check', () => {
    const steps = lessonSteps(lessonById.get('set-1/sara_a')!, { mastery: {}, now, listening: false })
    expect(steps.map(s => s.kind === 'game' ? s.game : s.kind)).toEqual(['warmup', 'card', 'vowel-match', 'quiz', 'findKey', 'complete'])
  })
  it('gives concept lessons slides and practice', () => {
    expect(lessonSteps(lessonById.get('concept-1/final_sounds')!, { mastery: {}, now, listening: false }).map(s => s.kind)).toEqual(['warmup', 'slides', 'quiz', 'complete'])
    // Opened before any letter is learned: nothing to ask, so no quiz (Stage 6.4.4), and the slides end with Continue.
    expect(lessonSteps(lessonById.get('concept-1/final_sounds')!, { mastery: {}, now, listening: false, learned: new Set() }).map(s => s.kind)).toEqual(['slides', 'complete'])
    expect(lessonSteps(lessonById.get('keyboard/home-position')!, { mastery: {}, now, listening: false }).map(s => s.kind)).toEqual(['slides', 'typing', 'complete'])
  })
  it('drills a new key in three stages whose help fades, in syllable-shaped groups, then real words', () => {
    for (let seed = 1; seed < 40; seed++) {
      const parts = findKeyDrill(['ข'], 'set-1/kho_khai', seeded(seed), ['ด'])
      const stages = parts.filter(p => p.say === 'keys')
      expect(stages.map(p => p.help)).toEqual(['easy', 'medium', 'hard'])
      expect(stages[0]!.text.startsWith('ข') || stages[0]!.text.split(' ')[0]!.includes('ข')).toBe(true)
      for (const p of stages) {
        // The new key three times a stage, in groups of 2–4 keys.
        expect([...p.text].filter(k => k === 'ข'), p.text).toHaveLength(3)
        for (const g of p.text.split(' ')) expect([...g].length, g).toBeGreaterThanOrEqual(2)
        for (const g of p.text.split(' ')) expect([...g].length, g).toBeLessThanOrEqual(4)
      }
      // Never the same key twice running, even across the spaces and stages.
      expect(noRepeats(stages.map(p => p.text).join(' ')), stages.map(p => p.text).join(' | ')).toBe(true)
      // Real words (if any) come last, on your own, said whole.
      for (const p of parts.filter(p => p.say !== 'keys')) expect(p).toMatchObject({ say: 'words', help: 'hard' })
    }
  })
  it('puts a new mark on a consonant in the drill', () => {
    const parts = findKeyDrill(['่'], 'concept-2/mai_ek', seeded(1))
    for (const p of parts.filter(p => p.say === 'keys')) {
      for (const g of p.text.split(' ')) {
        const keys = [...g]
        keys.forEach((k, i) => k === '่' && expect(keys[i - 1] && /[ก-ฮ]/.test(keys[i - 1]!), g).toBe(true))
      }
    }
  })
  it('makes set practice typing unaided: every key at least twice, never twice running', () => {
    for (let seed = 1; seed < 40; seed++) {
      const [part] = practiceTypingText(['ก', 'ข', 'ค', 'า'], seeded(seed))
      expect(part).toMatchObject({ help: 'hard', say: 'keys' })
      for (const k of ['ก', 'ข', 'ค', 'า']) expect([...part!.text].filter(c => c === k).length, `${k} in ${part!.text}`).toBeGreaterThanOrEqual(2)
      expect(noRepeats(part!.text), part!.text).toBe(true)
    }
  })
  it('lists only words the learner can type', () => {
    expect(typeableWords(['ก', 'า', 'ม'])).toEqual(expect.arrayContaining([]))
    for (const w of typeableWords(['ม', 'า', 'ด', 'ี'])) expect([...w].every(c => 'มาดี'.includes(c))).toBe(true)
  })
})

describe('resuming a lesson', () => {
  const steps = [{ kind: 'card' }, { kind: 'game' }, { kind: 'complete' }]

  it('resumes a lesson left part-way at the same step', () => {
    expect(resumeStep(steps, { lessonId: 'set-1/ko_kai', step: 1 }, 'set-1/ko_kai')).toBe(1)
  })

  it('starts afresh from a place saved on the Lesson complete screen (× after finishing)', () => {
    expect(resumeStep(steps, { lessonId: 'set-1/ko_kai', step: 2 }, 'set-1/ko_kai')).toBeNull()
    expect(resumeStep(steps, { lessonId: 'set-1/ko_kai', step: 9 }, 'set-1/ko_kai')).toBeNull()
  })

  it('ignores a place saved in another lesson', () => {
    expect(resumeStep(steps, { lessonId: 'set-1/kho_khai', step: 1 }, 'set-1/ko_kai')).toBeNull()
    expect(resumeStep(steps, null, 'set-1/ko_kai')).toBeNull()
  })
})

describe('placement', () => {
  it('asks two letter names, one class and two vowels per set', () => {
    const qs = placementQuestions(unitById.get('set-1')!, seeded(1))
    expect(qs).toHaveLength(5)
    expect(qs.filter(q => q.format === 'vowelSound')).toHaveLength(2)
    expect(qs.filter(q => q.format === 'letterClass')).toHaveLength(1)
    expect(new Set(qs.filter(q => q.format !== 'vowelSound').map(q => q.itemId)).size).toBe(3)
  })
  it('starts at the first failed set, but never past a concept lesson not done', () => {
    const passed = new Map([['set-1', true], ['set-2', true], ['set-3', false]])
    expect(placementResult(passed, new Set(), now)).toMatchObject({ startUnitId: 'set-3', knownUnitIds: ['set-1', 'set-2'] })
    const far = new Map(['set-1', 'set-2', 'set-3', 'set-4', 'set-5', 'set-6', 'set-7'].map(id => [id, true]))
    far.set('set-8', false)
    expect(placementResult(far, new Set(), now).startUnitId).toBe('concept-1')
  })
})

describe('what comes next', () => {
  const state = (over: Partial<PathState> = {}): PathState => ({ lessons: {}, results: [], placement: null, skipKeyboard: false, ...over })
  const done = (ids: string[]) => Object.fromEntries(ids.map(id => [id, { accuracy: 1, newItemAccuracy: 1, firstAt: now, at: now }]))
  it('starts with the introduction, then Keyboard basics unless it is skipped', () => {
    expect(nextStep(state())).toMatchObject({ kind: 'lesson', lesson: { id: 'intro/how-thai-works' } })
    const intro = done(['intro/how-thai-works'])
    expect(nextStep(state({ lessons: intro }))).toMatchObject({ kind: 'lesson', lesson: { id: 'keyboard/home-position' } })
    expect(nextStep(state({ lessons: intro, skipKeyboard: true }))).toMatchObject({ kind: 'lesson', lesson: { id: 'set-1/ko_kai' } })
  })
  it('leaves the introduction out after the placement check, or once lessons with letters have begun', () => {
    const placed = state({ skipKeyboard: true, placement: { at: now, startUnitId: 'set-1', knownUnitIds: [] } })
    expect(nextStep(placed)).toMatchObject({ lesson: { id: 'set-1/ko_kai' } })
    // A learner who started before the introduction existed goes on where they were.
    expect(nextStep(state({ skipKeyboard: true, lessons: done(['set-1/ko_kai']) }))).toMatchObject({ lesson: { id: 'set-1/sara_aa' } })
    // Keyboard basics alone doesn't count as having begun.
    expect(nextStep(state({ lessons: done(['keyboard/home-position']) }))).toMatchObject({ lesson: { id: 'intro/how-thai-works' } })
  })
  it('asks for set practice once a set\'s lessons are done', () => {
    const set1 = allLessons.filter(l => l.unitId === 'set-1').map(l => l.id)
    const s = state({ skipKeyboard: true, lessons: done(set1) })
    expect(unitStatus(unitById.get('set-1')!, s)).toBe('practice')
    expect(nextStep(s)).toEqual({ kind: 'practice', unitId: 'set-1' })
  })
  it('starts at the placement and skips sets checked as known', () => {
    const s = state({ skipKeyboard: true, placement: { at: now, startUnitId: 'set-3', knownUnitIds: ['set-1', 'set-2'] } })
    expect(nextStep(s)).toMatchObject({ lesson: { id: 'set-3/do_dek' } })
    expect(unitStatus(unitById.get('set-1')!, s)).toBe('checked')
  })
})

describe('set practice', () => {
  it('asks each graded item at least three times, with look-alikes, and adds carried-over items', () => {
    const games = practiceGames(unitById.get('set-2')!, ['ko_kai'], true)
    const sound = games.find(g => g.game === 'sound-quiz')!
    expect(sound.props.pool).toEqual(['cho_ching', 'cho_chang', 'so_so', 'yo_ying', 'no_nen', 'ko_kai'])
    expect(sound.props.count).toBe(18)
    expect(sound.props.lookAlike).toBe(true)
    expect(games.map(g => g.game)).toEqual(['sound-quiz', 'listening-quiz', 'class-sort', 'vowel-match', 'typing-dojo', 'memory', 'letter-rain'])
  })
  it('carries the weakest items under 70% into the next set', () => {
    const item = (itemId: string, accuracy: number) => ({ itemId, attempts: 10, correct: accuracy * 10, accuracy, grade: 'C' as const, weakestGame: null })
    expect(carryOverItems({ id: 'r', unitId: 'set-1', accuracy: 0.75, grade: 'C', recommendation: 'nextWithReview', at: now, items: [item('ko_kai', 0.5), item('kho_khai', 0.9), item('ngo_ngu', 0.6)] })).toEqual(['ko_kai', 'ngo_ngu'])
  })
})

describe('typing results', () => {
  it('ranks letters by recent typing mistakes, from typing games only', () => {
    const a = (itemId: string, correct: boolean, game = 'typing-dojo') => ({ id: Math.random().toString(), itemId, game, context: 'freestyle', unitId: null, correct, at: now }) as const
    expect(typingWeakest([a('ko_kai', false), a('ko_kai', true), a('do_dek', false), a('do_dek', false), a('so_suea', true), a('ngo_ngu', false, 'sound-quiz')])).toEqual(['do_dek', 'ko_kai'])
  })
})

describe('quick quiz', () => {
  it('builds each format with the answer among the options', () => {
    for (const format of ['letterName', 'nameLetter', 'letterClass', 'finalSound'] as const) {
      const q = quickQuestion('ko_kai', format, [], seeded(4))
      expect(q.optionIds).toContain(q.answerId)
    }
    expect(quickQuestion('sara_aa', 'shortLong').answerId).toBe('long')
    const v = quickQuestion('sara_aa', 'vowelSound', [], seeded(1))
    expect(v.optionIds).toContain('sara_a')
  })
  it('repeats the lesson\'s own item most in Practise again', () => {
    const qs = repeatQuestions(['do_dek', 'to_tao'], 6, [], 'letterName', seeded(3))
    expect(qs.filter(q => q.itemId === 'do_dek')).toHaveLength(3)
  })
  it('never asks the same item twice running (Stage 6.3: three in a row was possible)', () => {
    for (let seed = 0; seed < 300; seed++) {
      for (const [items, format] of [[['do_dek', 'to_tao'], 'letterName'], [['do_dek', 'to_tao', 'tho_thung'], 'nameLetter'], [['sara_aa', 'sara_a', 'sara_ii'], 'shortLong']] as const) {
        const ids = repeatQuestions(items, 6, [], format, seeded(seed)).map(q => q.itemId)
        expect(ids).toHaveLength(6)
        ids.forEach((id, i) => i > 0 && expect(id, `seed ${seed}: ${ids.join(' ')}`).not.toBe(ids[i - 1]))
      }
    }
  })
  it('asks a single item once: a repeat straight after the answer tests nothing', () => {
    expect(repeatQuestions(['sara_aa'], 4, ['sara_aa'], 'shortLong').map(q => q.itemId)).toEqual(['sara_aa'])
    expect(repeatQuestions([], 4, [], 'shortLong')).toEqual([])
  })
})

describe('a good place to stop (Stage 6.3)', () => {
  const set1 = unitById.get('set-1')!
  const day = new Date(2026, 11, 12, 15, 0).getTime()
  const rec = (at: number) => ({ accuracy: 1, newItemAccuracy: 1, firstAt: at, at })
  const all = (at: number, skip?: string) => Object.fromEntries(lessonsOf(set1).filter(l => l.id !== skip).map(l => [l.id, rec(at)]))

  it('is when every lesson in the set is done, the last today, and set practice isn\'t', () => {
    expect(finishedSetToday(set1, all(day - 60_000), [], day)).toBe(true)
  })
  it('isn\'t with a lesson left, set practice done, the lessons finished yesterday, or outside a set', () => {
    expect(finishedSetToday(set1, all(day, 'set-1/sara_a'), [], day)).toBe(false)
    const result = { id: 'r1', unitId: 'set-1', at: day, accuracy: 0.9, grade: 'A', items: [], recommendation: 'next' }
    expect(finishedSetToday(set1, all(day), [result as never], day)).toBe(false)
    expect(finishedSetToday(set1, all(day - 24 * 3600_000), [], day)).toBe(false)
    expect(finishedSetToday(unitById.get('concept-1')!, {}, [], day)).toBe(false)
  })
})

describe('tipCardLessons', () => {
  it('is the first letter and the first vowel from where the learner starts', () => {
    expect(tipCardLessons(undefined)).toEqual(['set-1/ko_kai', 'set-1/sara_aa'])
    expect(tipCardLessons('set-3')).toEqual(['set-3/do_dek', 'set-3/sara_uu'])
    expect(tipCardLessons('vowels-a')).toEqual(['vowels-a/sara_iia'])
  })
})
