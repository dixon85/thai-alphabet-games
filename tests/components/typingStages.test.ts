import { afterEach, describe, expect, it, vi } from 'vitest'
import { mockNuxtImport, mountSuspended } from '@nuxt/test-utils/runtime'
import { flushPromises } from '@vue/test-utils'
import TypingDojo from '~/components/games/TypingDojo.vue'
import FindKey from '~/components/lesson/FindKey.vue'

const { played } = vi.hoisted(() => ({ played: [] as string[] }))
mockNuxtImport('useAudio', () => () => ({
  play: async (id: string) => {
    played.push(id)
    return 'recording'
  },
  canPlay: () => true,
  preload: () => {},
  voicesLoaded: ref(true),
  thaiVoices: ref([]),
  hasThaiVoice: computed(() => true),
}))

const press = (code: string, key: string) => window.dispatchEvent(new KeyboardEvent('keydown', { code, key }))

describe('Typing Dojo in a lesson: support that fades', () => {
  it('marks the key at first, then leaves the learner on their own, saying each name before the key in every stage', async () => {
    played.length = 0
    const w = await mountSuspended(TypingDojo, {
      props: {
        mode: 'lesson',
        fullNames: ['ko_kai'],
        text: [
          { text: 'ก ด', say: 'keys', help: 'easy' },
          { text: 'ก', say: 'keys', help: 'hard'},
        ],
      },
      attachTo: document.body,
    })
    await flushPromises()
    // Guided: the badge, the keyboard, and the name before the key.
    expect(w.find('.stage').text()).toBe('Guided: the key is marked')
    expect(w.find('.kb').exists()).toBe(true)
    expect(played).toEqual(['ko_kai'])

    press('KeyD', 'd') // ก
    await flushPromises()
    // Guided: the space bar is named too (เว้นวรรค).
    expect(played.at(-1)).toBe('key-space')
    press('Space', ' ')
    await flushPromises()
    // ด comes straight after (typed fast), so Auto says the sound only (ด isn't one of the lesson's letters).
    expect(played.at(-1)).toBe('sound-do_dek')
    press('KeyF', 'f') // ด
    press('Space', ' ')
    await flushPromises()

    // On your own: no keyboard on a computer, but the name still comes before the key, as in the other stages…
    expect(w.find('.stage').text()).toBe('On your own')
    expect(w.find('.kb').exists()).toBe(false)
    expect(played.at(-1)).toBe('ko_kai')
    const before = played.length
    // …and nothing after it.
    press('KeyD', 'd')
    await flushPromises()
    expect(played.slice(before)).toEqual([])
    w.unmount()
  })

  it('names the space bar outside Guided help only after a pause on it', async () => {
    vi.useFakeTimers()
    played.length = 0
    const w = await mountSuspended(TypingDojo, {
      props: { mode: 'lesson', text: [{ text: 'ก ด', say: 'keys', help: 'medium' }] },
      attachTo: document.body,
    })
    await flushPromises()
    press('KeyD', 'd') // ก: now the space is next
    await flushPromises()
    expect(played).not.toContain('key-space')
    vi.advanceTimersByTime(1600)
    await flushPromises()
    expect(played.at(-1)).toBe('key-space')
    w.unmount()
    vi.useRealTimers()
  })

  it('shows no stage badge when the help doesn\'t change', async () => {
    const w = await mountSuspended(TypingDojo, { props: { mode: 'lesson', text: 'กา' }, attachTo: document.body })
    expect(w.find('.stage').exists()).toBe(false)
    w.unmount()
  })
})

describe('Typing Dojo in a lesson: never a key without its finger', () => {
  const coloured = (w: { find: (s: string) => { exists: () => boolean } }) => w.find('.kb [class*="finger-"]').exists()

  it('Keyboard only: keys coloured by finger, the hands as a key to the colours, then key and finger together', async () => {
    vi.useFakeTimers()
    const w = await mountSuspended(TypingDojo, { props: { mode: 'lesson', text: [{ text: 'กา', say: 'keys', help: 'medium' }] }, attachTo: document.body })
    await flushPromises()
    expect(coloured(w)).toBe(true)
    expect(w.find('.hands').text()).toContain('Each colour is one finger')
    expect(w.find('.kb .is-next').exists()).toBe(false)
    vi.advanceTimersByTime(2100)
    await flushPromises()
    expect(w.find('.kb .is-next').exists()).toBe(true)
    expect(w.find('.hands').text()).toContain('Left middle finger')
    w.unmount()
    vi.useRealTimers()
  })

  it('On your own: a mistake brings back the keyboard, the key, its finger and the home-row reminder', async () => {
    const w = await mountSuspended(TypingDojo, { props: { mode: 'lesson', text: [{ text: 'กา', say: 'keys', help: 'hard'}] }, attachTo: document.body })
    await flushPromises()
    expect(w.find('.kb').exists()).toBe(false)
    expect(w.find('.hands').exists()).toBe(false)
    press('KeyF', 'f') // ด: wrong
    await flushPromises()
    expect(w.find('.kb .is-next').exists()).toBe(true)
    expect(w.find('.hands').text()).toContain('Left middle finger')
    expect(w.find('.home-note').text()).toContain('Fingers back on the bumps')
    press('KeyD', 'd') // ก: right, so the help goes again
    await flushPromises()
    expect(w.find('.kb').exists()).toBe(false)
    expect(w.find('.home-note').exists()).toBe(false)
    w.unmount()
  })

  it('gives the lesson\'s own key Guided help again after two misses on your own', async () => {
    const w = await mountSuspended(TypingDojo, {
      props: { mode: 'lesson', focusChars: ['ก'], text: [{ text: 'กา กา', say: 'keys', help: 'hard'}] },
      attachTo: document.body,
    })
    await flushPromises()
    press('KeyF', 'f') // wrong
    press('KeyF', 'f') // wrong again
    press('KeyD', 'd') // ก
    press('KeyK', 'k') // า
    press('Space', ' ')
    await flushPromises()
    // The next ก: Guided.
    expect(w.find('.stage').text()).toBe('Guided: the key is marked')
    expect(w.find('.kb .is-next').exists()).toBe(true)
    w.unmount()
  })

  it('shows accuracy, not speed, in lessons', async () => {
    const w = await mountSuspended(TypingDojo, { props: { mode: 'lesson', text: 'กา' }, attachTo: document.body })
    expect(w.text()).not.toContain('wpm')
    w.unmount()
  })
})

describe('typing on a phone: no finger teaching', () => {
  const onScreen = () => {
    useState('likely-input-decided').value = true
    useState('likely-input').value = 'screen'
  }
  const tap = (w: { findAll: (s: string) => { text: () => string, trigger: (e: string) => Promise<void> }[] }, char: string) =>
    w.findAll('.kb button.key').find(b => b.text().includes(char))!.trigger('click')
  afterEach(() => (useState('likely-input').value = 'keys'))

  it('shows no hands, finger colours or home-row note, even after a mistake', async () => {
    onScreen()
    const w = await mountSuspended(TypingDojo, { props: { mode: 'lesson', text: [{ text: 'กา', say: 'keys', help: 'medium' }] }, attachTo: document.body })
    await flushPromises()
    expect(w.find('.kb').exists()).toBe(true)
    expect(w.find('.kb [class*="finger-"]').exists()).toBe(false)
    expect(w.find('.hands').exists()).toBe(false)
    await tap(w, 'ด') // wrong
    await flushPromises()
    expect(w.find('.hands').exists()).toBe(false)
    expect(w.find('.home-note').exists()).toBe(false)
    w.unmount()
  })

  it('Find the key shows the key on the keyboard and a tip to use both thumbs, not the hands', async () => {
    onScreen()
    const w = await mountSuspended(FindKey, { props: { chars: ['ก'], text: [{ text: 'กา', say: 'keys', help: 'easy' }], unitId: 'set-1' } })
    await flushPromises()
    expect(w.find('.kb .is-next').exists()).toBe(true)
    expect(w.find('.kb [class*="finger-"]').exists()).toBe(false)
    expect(w.find('.hands').exists()).toBe(false)
    expect(w.text()).toContain('Type with both thumbs')
    w.unmount()
  })

  it('Find the key on a computer still shows the finger', async () => {
    const w = await mountSuspended(FindKey, { props: { chars: ['ก'], text: [{ text: 'กา', say: 'keys', help: 'easy' }], unitId: 'set-1' } })
    await flushPromises()
    expect(w.find('.hands').text()).toContain('Left middle finger')
    expect(w.text()).not.toContain('both thumbs')
    w.unmount()
  })
})
