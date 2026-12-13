import { describe, expect, it, vi } from 'vitest'
import { mockNuxtImport, mountSuspended } from '@nuxt/test-utils/runtime'
import { flushPromises, type VueWrapper } from '@vue/test-utils'
import IntroLesson from '~/components/lesson/IntroLesson.vue'

// The introduction (Stage 6.4), with Next waiting for each screen's sounds and task (Stage 6.4.2). A stand-in
// for useAudio: every sound plays at once and reports its end.
const fake = vi.hoisted(() => ({
  played: [] as string[],
  voicesLoaded: { value: true },
  canPlay: (_id: string) => true,
  nowPlaying: { value: null as string | null },
  playingInTurn: { value: false },
}))
mockNuxtImport('useAudio', () => () => {
  const nowPlaying = ref<string | null>(null)
  const voicesLoaded = ref(true)
  fake.nowPlaying = nowPlaying
  fake.voicesLoaded = voicesLoaded
  const one = async (id: string) => {
    fake.played.push(id)
    return 'voice' as const
  }
  return {
    voicesLoaded,
    canPlay: (id: string) => fake.canPlay(id),
    nowPlaying,
    playingInTurn: ref(false),
    play: one,
    playToEnd: one,
    playAll: async (sounds: { id: string }[]) => {
      for (const s of sounds) await one(s.id)
      return true
    },
    stop: () => {},
  }
})

type W = VueWrapper<InstanceType<typeof IntroLesson>>
const button = (w: W, text: string | RegExp) => w.findAll('button').find(b => (typeof text === 'string' ? b.text() === text : text.test(b.text())))!
const nextButton = (w: W) => button(w, /^(Next|Continue)/)
const playAll = (w: W) => button(w, /Play all/).trigger('click')

/** Does what screen n asks. */
async function complete(w: W, n: number) {
  if (n === 1 || n === 5) await playAll(w)
  if (n === 2) {
    await playAll(w)
    await w.findAll('.intro__options button')[1]!.trigger('click')
  }
  if (n === 3) for (const chip of w.findAll('.intro__chip')) await chip.trigger('keydown', { key: 'Enter' })
  if (n === 4) {
    await playAll(w)
    await button(w, 'Hear one and guess the tone').trigger('click')
    for (const option of w.findAll('.intro__options button')) {
      await option.trigger('click')
      if (w.find('.intro__verdict').text().startsWith('Right')) break
    }
  }
  if (n === 6) {
    const gaps = w.findAll('.intro__gap')
    await gaps[1]!.trigger('click')
    await gaps[3]!.trigger('click')
  }
  await flushPromises()
}

describe('IntroLesson', () => {
  it('has six screens, each with Skip, and ends with Continue', async () => {
    const w = await mountSuspended(IntroLesson) as W
    const titles: string[] = []
    for (let n = 1; n <= 6; n++) {
      titles.push(w.find('h2').text())
      if (n < 6) expect(w.text()).toContain('Skip the introduction')
      await complete(w, n)
      await nextButton(w).trigger('click')
    }
    expect(titles).toEqual(['44 letters, each with a name', 'Why the names matter', 'Vowels go around the consonant', 'Five tones', 'Every letter has a class', 'No spaces between words'])
    expect(w.emitted('done')).toHaveLength(1)
  })

  it('waits for every name to be heard, by tapping each or with Play all', async () => {
    const w = await mountSuspended(IntroLesson) as W
    expect(nextButton(w).attributes('disabled')).toBeDefined()
    expect(w.find('#intro-wait').text()).toContain('Hear each letter\'s name first')
    const tiles = w.findAll('.intro__tile')
    await tiles[0]!.trigger('click')
    await tiles[1]!.trigger('click')
    await flushPromises()
    expect(nextButton(w).attributes('disabled')).toBeDefined()
    await tiles[2]!.trigger('click')
    await flushPromises()
    expect(nextButton(w).attributes('disabled')).toBeUndefined()
  })

  it('waits for the right answer, and for a sound to end', async () => {
    const w = await mountSuspended(IntroLesson) as W
    await complete(w, 1)
    await nextButton(w).trigger('click')
    await playAll(w)
    await w.findAll('.intro__options button')[0]!.trigger('click')
    await flushPromises()
    expect(nextButton(w).attributes('disabled')).toBeDefined()
    await w.findAll('.intro__options button')[1]!.trigger('click')
    await flushPromises()
    expect(nextButton(w).attributes('disabled')).toBeUndefined()
    fake.nowPlaying.value = 'kho_khwai'
    await nextTick()
    expect(nextButton(w).attributes('disabled')).toBeDefined()
    expect(w.find('#intro-wait').text()).toBe('Next is ready when the sound ends.')
    fake.nowPlaying.value = null
  })

  it('counts a sound the device can\'t play as heard', async () => {
    fake.canPlay = () => false
    const w = await mountSuspended(IntroLesson) as W
    expect(nextButton(w).attributes('disabled')).toBeUndefined()
    fake.canPlay = () => true
  })

  it('offers Play all only where listening is the point', async () => {
    const w = await mountSuspended(IntroLesson) as W
    const has: boolean[] = []
    for (let n = 1; n <= 6; n++) {
      has.push(w.findAll('button').some(b => /Play all/.test(b.text())))
      await complete(w, n)
      if (n < 6) await nextButton(w).trigger('click')
    }
    expect(has).toEqual([true, true, false, true, true, false])
  })

  it('ends straight away on Skip', async () => {
    const w = await mountSuspended(IntroLesson) as W
    await button(w, 'Skip the introduction').trigger('click')
    expect(w.emitted('done')).toHaveLength(1)
  })

  it('places a vowel by tapping it and then ก, or with Enter on it', async () => {
    const w = await mountSuspended(IntroLesson) as W
    await complete(w, 1)
    await nextButton(w).trigger('click')
    await complete(w, 2)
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
    const w = await mountSuspended(IntroLesson) as W
    for (let n = 1; n <= 5; n++) {
      await complete(w, n)
      await nextButton(w).trigger('click')
    }
    const gaps = w.findAll('.intro__gap')
    expect(gaps).toHaveLength(6)
    await gaps[0]!.trigger('click')
    expect(gaps[0]!.attributes('aria-pressed')).toBe('false')
    expect(w.find('.intro__verdict').text()).toBe('Not a word break: try another gap.')
    await gaps[1]!.trigger('click')
    await gaps[3]!.trigger('click')
    expect(w.find('.intro__verdict').text()).toContain('ไป bpai · กิน gin · ข้าว kâao')
    expect(nextButton(w).text()).toMatch(/^Continue/)
  })
})
