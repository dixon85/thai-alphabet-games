import { describe, expect, it, vi } from 'vitest'
import { mockNuxtImport, mountSuspended } from '@nuxt/test-utils/runtime'
import { flushPromises, type VueWrapper } from '@vue/test-utils'
import LessonSlides from '~/components/lesson/LessonSlides.vue'

// Stage 6.4.4: a concept slide's Next waits for its examples to be heard and its questions answered, as the
// introduction and the cards do. A stand-in for useAudio: every sound plays at once and reports its end.
const fake = vi.hoisted(() => ({ canPlay: (_id: string) => true }))
mockNuxtImport('useAudio', () => () => {
  const one = async () => 'voice' as const
  return {
    voicesLoaded: ref(true),
    canPlay: (id: string) => fake.canPlay(id),
    nowPlaying: ref<string | null>(null),
    playingInTurn: ref(false),
    play: one,
    playToEnd: one,
    playAll: async () => true,
    stop: () => {},
  }
})

type W = VueWrapper<InstanceType<typeof LessonSlides>>
const nextButton = (w: W) => w.findAll('button').find(b => /^(Next|Practise it|Continue)/.test(b.text()))!

describe('LessonSlides waiting', () => {
  it('waits until each example has been heard, one by one or with Play all', async () => {
    const w = await mountSuspended(LessonSlides, { props: { kind: 'concept', item: 'live_dead' } }) as W
    expect(nextButton(w).attributes('disabled')).toBeDefined()
    expect(w.find('#slides-wait').text()).toBe('Hear each example first: tap 🔊, or Play all.')
    const plays = w.findAll('.slides__examples button')
    await plays[0]!.trigger('click')
    await flushPromises()
    expect(nextButton(w).attributes('disabled')).toBeDefined()
    await plays[1]!.trigger('click')
    await flushPromises()
    expect(nextButton(w).attributes('disabled')).toBeUndefined()
    await nextButton(w).trigger('click')
    await w.findAll('button').find(b => /Play all/.test(b.text()))!.trigger('click')
    await flushPromises()
    expect(nextButton(w).attributes('disabled')).toBeUndefined()
  })

  it('waits until each question is answered, and ends with Continue when nothing follows', async () => {
    const w = await mountSuspended(LessonSlides, { props: { kind: 'concept', item: 'live_dead', practiceNext: false } }) as W
    for (let i = 0; i < 3; i++) {
      await w.findAll('button').find(b => /Play all/.test(b.text()))!.trigger('click')
      await flushPromises()
      await nextButton(w).trigger('click')
    }
    expect(w.find('#slides-wait').text()).toBe('Answer each question first.')
    const questions = w.findAll('.slides__question')
    for (const [i, q] of questions.entries()) {
      expect(nextButton(w).attributes('disabled'), `before question ${i + 1}`).toBeDefined()
      await q.findAll('button')[0]!.trigger('click')
    }
    await flushPromises()
    expect(nextButton(w).attributes('disabled')).toBeUndefined()
    expect(nextButton(w).text()).toMatch(/^Continue/)
  })

  it('doesn\'t wait for a sound the device can\'t play, or on a slide with nothing to hear or answer', async () => {
    fake.canPlay = () => false
    const silent = await mountSuspended(LessonSlides, { props: { kind: 'concept', item: 'live_dead' } }) as W
    expect(nextButton(silent).attributes('disabled')).toBeUndefined()
    fake.canPlay = () => true
    const keyboard = await mountSuspended(LessonSlides, { props: { kind: 'keyboard', item: 'home-position' } }) as W
    expect(nextButton(keyboard).attributes('disabled')).toBeUndefined()
  })
})
