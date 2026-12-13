import { describe, expect, it } from 'vitest'
import { mountSuspended } from '@nuxt/test-utils/runtime'
import { lessonById } from '#content/curriculum'
import { letterById } from '#content/letters'
import { vowelById } from '#content/vowels'
import IntroLesson from '~/components/lesson/IntroLesson.vue'
import LessonSlides from '~/components/lesson/LessonSlides.vue'
import LessonComplete from '~/components/lesson/LessonComplete.vue'
import ReadNowWords from '~/components/lesson/ReadNowWords.vue'
import RomanisationTip from '~/components/lesson/RomanisationTip.vue'
import LetterCard from '~/components/common/LetterCard.vue'
import VowelCard from '~/components/common/VowelCard.vue'
import { validateSavedProgress } from '~/utils/progressFile'

// Stage 6.4: the introduction, the deeper concept lessons, words you can read now, sound-alike families and
// the romanisation suggestion.

const nextButton = (w: { findAll: (s: string) => { text: () => string, trigger: (e: string) => Promise<void> }[] }) =>
  w.findAll('button').find(b => /^(Next|Finish)/.test(b.text()))!

describe('IntroLesson', () => {
  it('has six screens, each with Skip, and finishes on the last', async () => {
    const w = await mountSuspended(IntroLesson)
    const titles: string[] = []
    for (let i = 0; i < 6; i++) {
      titles.push(w.find('h2').text())
      if (i < 5) expect(w.text()).toContain('Skip the introduction')
      await nextButton(w).trigger('click')
    }
    expect(titles).toEqual(['44 letters, each with a name', 'Why the names matter', 'Vowels go around the consonant', 'Five tones', 'Every letter has a class', 'No spaces between words'])
    expect(w.emitted('done')).toHaveLength(1)
  })

  it('ends straight away on Skip', async () => {
    const w = await mountSuspended(IntroLesson)
    await w.findAll('button').find(b => b.text() === 'Skip the introduction')!.trigger('click')
    expect(w.emitted('done')).toHaveLength(1)
  })

  it('places a vowel by tapping it and then ก, or with Enter on it', async () => {
    const w = await mountSuspended(IntroLesson)
    await nextButton(w).trigger('click')
    await nextButton(w).trigger('click')
    const chips = w.findAll('.intro__chip')
    await chips[1]!.trigger('click')
    expect(chips[1]!.attributes('aria-pressed')).toBe('true')
    await w.find('.intro__target').trigger('click')
    expect(w.find('.intro__target').text()).toBe('เก')
    expect(w.find('.intro__verdict').text()).toBe('เก: gee')
    await chips[3]!.trigger('keydown', { key: 'Enter' })
    expect(w.find('.intro__target').text()).toBe('กุ')
  })

  it('splits the phrase only at word breaks', async () => {
    const w = await mountSuspended(IntroLesson)
    for (let i = 0; i < 5; i++) await nextButton(w).trigger('click')
    const gaps = w.findAll('.intro__gap')
    expect(gaps).toHaveLength(6)
    await gaps[0]!.trigger('click')
    expect(gaps[0]!.attributes('aria-pressed')).toBe('false')
    expect(w.find('.intro__verdict').text()).toBe('Not a word break: try another gap.')
    await gaps[1]!.trigger('click')
    await gaps[3]!.trigger('click')
    expect(w.find('.intro__verdict').text()).toContain('ไป bpai · กิน gin · ข้าว kâao')
  })
})

describe('LessonSlides questions', () => {
  it('hide the romanisation until answered, then say whether it was right', async () => {
    const w = await mountSuspended(LessonSlides, { props: { kind: 'concept', item: 'tone_rules' } })
    for (let i = 0; i < 3; i++) await nextButton(w).trigger('click')
    expect(w.find('.slides__table').text()).toContain('falling')
    await nextButton(w).trigger('click')
    const first = w.findAll('.slides__question')[0]!
    expect(first.text()).toContain('high, live')
    expect(first.text()).not.toContain('tǔng')
    await first.findAll('button').find(b => b.text() === 'Low')!.trigger('click')
    expect(first.find('.slides__verdict').text()).toBe('Not quite: it\'s Rising, tǔng.')
    // One answer each: a second pick changes nothing.
    await first.findAll('button').find(b => b.text().endsWith('Rising'))!.trigger('click')
    expect(first.find('.slides__verdict').text()).toBe('Not quite: it\'s Rising, tǔng.')
  })
})

describe('LessonComplete', () => {
  it('shows no score after the introduction, and how to go on', async () => {
    const w = await mountSuspended(LessonComplete, { props: { lesson: lessonById.get('intro/how-thai-works')!, accuracy: 1, newItemAccuracy: 1, scored: false } })
    expect(w.text()).not.toContain('%')
    expect(w.text()).toContain('Next comes Keyboard basics')
  })

  it('shows the words you can read now after a set\'s last lesson only', async () => {
    const last = await mountSuspended(LessonComplete, { props: { lesson: lessonById.get('set-1/sara_a')!, accuracy: 1, newItemAccuracy: 1 } })
    expect(last.text()).toContain('Words you can read now')
    const mid = await mountSuspended(LessonComplete, { props: { lesson: lessonById.get('set-1/ko_kai')!, accuracy: 1, newItemAccuracy: 1 } })
    expect(mid.text()).not.toContain('Words you can read now')
  })
})

describe('ReadNowWords', () => {
  it('shows a word\'s sound and meaning once tapped, and every earlier word under All your words', async () => {
    const w = await mountSuspended(ReadNowWords, { props: { unitId: 'set-2' } })
    const tea = w.findAll('.read-now__word')[0]!
    expect(tea.find('.read-now__more').classes()).toContain('read-now__more--hidden')
    await tea.trigger('click')
    expect(tea.find('.read-now__more').classes()).not.toContain('read-now__more--hidden')
    expect(tea.text()).toBe('ชา chaa · tea')
    expect(w.find('.read-now__all summary').text()).toBe('All your words (11)')
  })
})

describe('RomanisationTip', () => {
  it('hides romanisation on request, says how to undo it, and doesn\'t come back', async () => {
    const settings = useSettingsStore()
    const w = await mountSuspended(RomanisationTip)
    await w.findAll('button').find(b => b.text() === 'Hide romanisation')!.trigger('click')
    expect(settings.settings.showRomanisation).toBe(false)
    expect(w.text()).toContain('Turn it back on any time in Settings')
    expect(w.find('a').attributes('href')).toContain('#romanisation')
    settings.update({ showRomanisation: true })
    const again = await mountSuspended(RomanisationTip)
    expect(again.text()).toBe('')
    settings.reset()
  })
})

describe('cards', () => {
  it('say which letters a letter sounds like, and that the classes differ', async () => {
    const w = await mountSuspended(LetterCard, { props: { letter: letterById.get('kho_khwai')!, showKeyboard: false } })
    const more = w.findAll('.letter-card__more').find(b => b.text().includes('ข'))!
    await more.trigger('click')
    const note = w.find('.letter-card__status').text()
    expect(note).toContain('The second k: it sounds like ข. Thai tells them apart by name: this is kɔɔ kwaai.')
    expect(note).toContain('ข is high class and ค is low class')
    const first = await mountSuspended(LetterCard, { props: { letter: letterById.get('kho_khai')!, showKeyboard: false } })
    expect(first.text()).not.toContain('Sounds like')
  })

  it('show เอิ on the เออ card', async () => {
    const w = await mountSuspended(VowelCard, { props: { vowel: vowelById.get('sara_ooe')! } })
    expect(w.text()).toContain('เดิน')
    expect(w.text()).toContain('Before a final consonant, เออ is written เอิ')
  })
})

describe('renamed lessons', () => {
  it('read Mai tri and Mai chattawa as one lesson, keeping the best of both', () => {
    const at = (accuracy: number, firstAt: number) => ({ accuracy, newItemAccuracy: accuracy, firstAt, at: firstAt })
    const saved = validateSavedProgress({ attempts: [], results: [], mastery: {}, lessons: { 'concept-3/mai_tri': at(0.8, 5), 'concept-3/mai_chattawa': at(0.9, 3) } })!
    expect(saved.lessons).toEqual({ 'concept-3/rare_marks': { accuracy: 0.9, newItemAccuracy: 0.9, firstAt: 3, at: 5 } })
  })
})
