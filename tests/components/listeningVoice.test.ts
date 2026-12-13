import { describe, expect, it, vi } from 'vitest'
import { mountSuspended } from '@nuxt/test-utils/runtime'
import { nextTick } from 'vue'
import { flushPromises } from '@vue/test-utils'
import { useSettingsStore } from '~/stores/settings'
import ListeningQuiz from '~/components/games/ListeningQuiz.vue'

// Which items have a clip is set here, not by content/recorded.json, so these tests mean the same before and
// after the clips are made. The test environment has no Thai device voice.
const recorded = vi.hoisted(() => new Set<string>())
vi.mock('#content/audio', async importOriginal => ({ ...await importOriginal<object>(), recordedItems: recorded }))

const pool = ['ko_kai', 'kho_khai', 'ngo_ngu', 'cho_chan']

describe('ListeningQuiz without a Thai device voice', () => {
  it('explains how to add one when the letters have no clips', async () => {
    recorded.clear()
    const w = await mountSuspended(ListeningQuiz, { props: { pool } })
    await nextTick()
    expect(w.text()).toContain('no Thai voice')
  })

  it('plays the clips instead, with no warning', async () => {
    for (const id of pool) recorded.add(id)
    const w = await mountSuspended(ListeningQuiz, { props: { pool } })
    await nextTick()
    expect(w.text()).not.toContain('no Thai voice')
    expect(w.find('.frame__ready').exists()).toBe(true)
  })
})

describe('ListeningQuiz keys', () => {
  it('starts and plays with any key, then plays again with R (Stage 6.3; Space before)', async () => {
    for (const id of pool) recorded.add(id)
    const played: string[] = []
    vi.stubGlobal('Audio', class {
      paused = true
      ended = false
      constructor(public src: string) {}
      play() {
        played.push(this.src)
        this.paused = false
        return Promise.resolve()
      }

      pause() {
        this.paused = true
      }

      // The app waits for the clip's end (Stage 6.4: the ring on what's playing, Play all).
      addEventListener() {}
    })
    useSettingsStore().update({ keepSpeakersAwake: false })
    const w = await mountSuspended(ListeningQuiz, { props: { pool, mode: 'lesson', count: 3 } })
    await nextTick()
    expect(w.text()).toContain('Start and play')
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'k' }))
    await flushPromises()
    expect(w.text()).toContain('Play again')
    expect(played).toHaveLength(1)
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'พ', code: 'KeyR' }))
    await flushPromises()
    expect(played).toHaveLength(2)
    expect(played[1]).toBe(played[0])
    vi.unstubAllGlobals()
  })
})
