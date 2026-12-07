import { describe, expect, it, vi } from 'vitest'
import { mountSuspended } from '@nuxt/test-utils/runtime'
import { nextTick } from 'vue'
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
