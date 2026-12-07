import { describe, expect, it } from 'vitest'
import { h } from 'vue'
import { mountSuspended } from '@nuxt/test-utils/runtime'
import type { Attempt } from '#shared/types/progress'
import { lessonById } from '#content/curriculum'
import QuickQuiz from '~/components/lesson/QuickQuiz.vue'
import LessonComplete from '~/components/lesson/LessonComplete.vue'
import PlacementCheck from '~/components/lesson/PlacementCheck.vue'
import GameBar from '~/components/common/GameBar.vue'
import { quickQuestion } from '~/utils/quickQuiz'

describe('QuickQuiz', () => {
  it('counts "I don\'t know" as wrong, without marking an answer', async () => {
    const w = await mountSuspended(QuickQuiz, { props: { questions: [quickQuestion('ko_kai', 'letterClass')], context: 'placement', unsure: true, reveal: false } })
    await w.findAll('button').find(b => b.text() === 'I don\'t know')!.trigger('click')
    const [[attempt]] = w.emitted('answer') as [[Attempt]]
    expect(attempt).toMatchObject({ itemId: 'ko_kai', correct: false, context: 'placement', game: 'class-sort' })
    expect(w.find('.option--wrong').exists()).toBe(false)
    expect(w.find('.option--right').exists()).toBe(true)
  })

  it('asks first, and shows the item in place of the prompt only after a mistake', async () => {
    const q = quickQuestion('ko_kai', 'letterClass')
    const w = await mountSuspended(QuickQuiz, { props: { questions: [q], context: 'warmup' } })
    expect(w.find('.quick__reveal').exists()).toBe(false)
    expect(w.find('.game__prompt').text()).toBe('ก')
    await w.findAll('.option').find(o => o.text().includes('High'))!.trigger('click')
    expect(w.find('.quick__reveal').text()).toContain('gɔɔ gài')
    expect(w.find('.game__prompt').exists()).toBe(false)
  })
})

describe('LessonComplete', () => {
  const lesson = lessonById.get('set-1/ko_kai')!

  it('recommends practising the new letter again under 70%', async () => {
    const w = await mountSuspended(LessonComplete, { props: { lesson, accuracy: 0.6, newItemAccuracy: 0.5 } })
    const primary = w.find('.btn--primary')
    expect(primary.text()).toBe('Practise ก again')
    await primary.trigger('click')
    expect(w.emitted('practise')).toHaveLength(1)
  })

  it('suggests a break after three lessons today, with Next lesson anyway', async () => {
    const progress = useProgressStore()
    for (const id of ['set-1/ko_kai', 'set-1/sara_aa', 'set-1/kho_khai']) progress.completeLesson(id, 1, 1)
    const w = await mountSuspended(LessonComplete, { props: { lesson, accuracy: 0.9, newItemAccuracy: 0.9 } })
    expect(w.find('.btn--primary').text()).toBe('Practise')
    expect(w.text()).toContain('Next lesson anyway')
    progress.reset()
  })

  it('otherwise goes on to the next lesson', async () => {
    const w = await mountSuspended(LessonComplete, { props: { lesson, accuracy: 0.9, newItemAccuracy: 0.9 } })
    expect(w.find('.btn--primary').text()).toBe('Next lesson')
  })
})

describe('progress', () => {
  it('keeps typing answers out of how well a letter is known', () => {
    const progress = useProgressStore()
    const at = Date.now()
    progress.recordAttempts([
      { id: 'a', itemId: 'ngo_ngu', game: 'typing-dojo', context: 'lesson', unitId: 'keyboard', correct: false, at },
      { id: 'b', itemId: 'ko_kai', game: 'sound-quiz', context: 'lesson', unitId: 'set-1', correct: true, at },
    ])
    expect(progress.data.mastery.ngo_ngu).toBeUndefined()
    expect(progress.data.mastery.ko_kai?.seen).toBe(1)
    expect(progress.data.attempts).toHaveLength(2)
    progress.reset()
  })
})

describe('GameBar', () => {
  it('puts the title first and the progress straight after it, with the buttons at the end', async () => {
    const w = await mountSuspended(GameBar, {
      props: { title: 'Set 1 · ข', progress: { short: '3/7', long: 'Step 3 of 7' } },
      slots: { default: () => h('button', { type: 'button' }, '×') },
    })
    const parts = [...w.element.children].map(e => e.className)
    expect(parts).toEqual(['bar__title', 'bar__progress', 'bar__end'])
    expect(w.find('.bar__progress').text()).toContain('3/7')
    expect(w.find('.bar__progress .visually-hidden').text()).toBe('Step 3 of 7')
  })

  it('carries a short title for narrow bars', async () => {
    const w = await mountSuspended(GameBar, { props: { title: 'Check where to start · Set 1', titleShort: 'Check · Set 1' } })
    expect(w.find('.bar__long').text()).toBe('Check where to start · Set 1')
    expect(w.find('.bar__short').text()).toBe('Check · Set 1')
  })
})

describe('PlacementCheck', () => {
  it('shows the check, the set and the question number in the game bar, full screen', async () => {
    const w = await mountSuspended(PlacementCheck)
    await w.findAll('button').find(b => b.text() === 'Start the check')!.trigger('click')
    expect(w.find('.bar__long').text()).toBe('Check where to start · Set 1')
    expect(w.find('.bar__short').text()).toBe('Check · Set 1')
    expect(w.find('.bar__progress').text()).toContain('1/5')
    expect(usePlaying().value).toBe(true)
    await w.findAll('button').find(b => b.text() === 'I don\'t know')!.trigger('click')
    await w.find('.btn--primary').trigger('click')
    expect(w.find('.bar__progress').text()).toContain('2/5')
    w.unmount()
    expect(usePlaying().value).toBe(false)
  })
})
