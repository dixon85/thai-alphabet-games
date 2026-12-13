import { describe, expect, it, vi } from 'vitest'
import { useAudio } from '~/composables/useAudio'
import { useSettingsStore } from '~/stores/settings'

// Every letter here has a clip, whatever content/recorded.json holds.
vi.mock('#content/audio', async importOriginal => ({ ...await importOriginal<object>(), recordedItems: new Set(['ko_kai', 'kho_khai']) }))

describe('playing clips', () => {
  it('stops the last clip when the next one starts, so fast typing never layers sounds', async () => {
    useSettingsStore().update({ keepSpeakersAwake: false })
    const players: { src: string, paused: boolean }[] = []
    vi.stubGlobal('Audio', class {
      paused = true
      constructor(public src: string) {
        players.push(this)
      }

      play() {
        this.paused = false
        return Promise.resolve()
      }

      pause() {
        this.paused = true
      }

      // The app waits for the clip's end (Stage 6.4: the ring on what's playing, Play all).
      addEventListener() {}
    })
    const { play } = useAudio()
    expect(await play('ko_kai')).toBe('recording')
    expect(await play('kho_khai')).toBe('recording')
    expect(players.map(p => [p.src, p.paused])).toEqual([['/audio/ko_kai.mp3', true], ['/audio/kho_khai.mp3', false]])
    vi.unstubAllGlobals()
  })
})
