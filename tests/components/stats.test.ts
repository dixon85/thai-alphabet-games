import { mockNuxtImport, mountSuspended } from '@nuxt/test-utils/runtime'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { defineComponent } from 'vue'

// The real config, with a website id: as if NUXT_PUBLIC_UMAMI_WEBSITE_ID were set.
mockNuxtImport('useRuntimeConfig', original => () => {
  const real = original()
  return { ...real, public: { ...real.public, umamiWebsiteId: 'site-id' } }
})

afterEach(() => {
  delete (window as { umami?: unknown }).umami
  useSettingsStore().update({ usageStats: true })
})

const Probe = defineComponent({
  setup: () => ({ stats: useStats() }),
  template: '<p>{{ stats.available }}</p>',
})

describe('useStats', () => {
  it('sends an event while statistics are on, and nothing once they\'re turned off', async () => {
    const track = vi.fn()
    ;(window as { umami?: unknown }).umami = { track }
    const w = await mountSuspended(Probe)
    const { stats } = w.vm as unknown as { stats: ReturnType<typeof useStats> }
    stats.track('lesson-complete', { lesson: 'set-1/ko_kai' })
    useSettingsStore().update({ usageStats: false })
    stats.track('lesson-complete', { lesson: 'set-1/kho_khai' })
    expect(track.mock.calls).toEqual([['lesson-complete', { lesson: 'set-1/ko_kai' }]])
  })
})
