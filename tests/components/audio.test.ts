import { describe, expect, it, vi } from 'vitest'
import { useAudio } from '~/composables/useAudio'
import { useSettingsStore } from '~/stores/settings'
import { SOUND_BACKSTOP_MS } from '~/utils/playInTurn'

// Every letter here has a clip, whatever content/recorded.json holds.
vi.mock('#content/recordedItems', () => ({ recordedItems: new Set(['ko_kai', 'kho_khai']) }))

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

describe('a clip that never starts', () => {
  it('holds nothing up for more than the limit: play gives up, and Play all finishes', async () => {
    useSettingsStore().update({ keepSpeakersAwake: false })
    // A start that never comes: a stalled download or decode, or a browser that never lets sound begin.
    const players: { paused: boolean }[] = []
    vi.stubGlobal('Audio', class {
      paused = true
      constructor() {
        players.push(this)
      }

      play() {
        return new Promise(() => {})
      }

      pause() {
        this.paused = true
      }

      addEventListener() {}
    })
    vi.useFakeTimers()
    const { play, playAll, playingInTurn, nowPlaying } = useAudio()
    const one = play('ko_kai')
    // Busy from the moment it's asked for, so nothing waiting for quiet goes ahead while it loads.
    expect(nowPlaying.value).toBe('ko_kai')
    await vi.advanceTimersByTimeAsync(SOUND_BACKSTOP_MS)
    expect(await one).toBe('none')
    expect(nowPlaying.value).toBeNull()
    const all = playAll([{ id: 'ko_kai' }, { id: 'kho_khai' }])
    expect(playingInTurn.value).toBe(true)
    await vi.advanceTimersByTimeAsync(2 * SOUND_BACKSTOP_MS)
    await all
    expect(playingInTurn.value).toBe(false)
    vi.useRealTimers()
    vi.unstubAllGlobals()
  })
})
