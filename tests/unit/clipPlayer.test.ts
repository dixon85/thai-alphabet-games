import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cachedClips, CLIP_CACHE_SIZE, playClip, preloadClips, resetClipPlayer, stopClip, voiceStart } from '~/utils/clipPlayer'

// A fake Web Audio: decoding records which clips were fetched; sources record start and stop.
const fetched: string[] = []
const sources: { id: string, started: boolean, stopped: boolean, offset: number }[] = []
let decodeOk = true

// 48 kHz; 'quiet-' clips start with 100 ms of silence.
class FakeBuffer {
  sampleRate = 48000
  constructor(public id: string) {}
  getChannelData() {
    const d = new Float32Array(48000)
    d.fill(0.5, this.id.startsWith('quiet-') ? 4800 : 0)
    return d
  }
}
class FakeOffline {
  async decodeAudioData(data: ArrayBuffer) {
    if (!decodeOk) throw new Error('bad clip')
    return new FakeBuffer(new TextDecoder().decode(data))
  }
}
class FakeContext {
  state = 'suspended'
  destination = {}
  async resume() {
    this.state = 'running'
  }

  async close() {}
  createBufferSource() {
    const s = { id: '', started: false, stopped: false, offset: 0, buffer: null as FakeBuffer | null, onended: null, connect: () => {}, start(_when: number, offset = 0) {
      s.id = s.buffer!.id
      s.started = true
      s.offset = offset
    }, stop() {
      s.stopped = true
    } }
    sources.push(s)
    return s
  }
}

beforeEach(() => {
  fetched.length = 0
  sources.length = 0
  decodeOk = true
  vi.stubGlobal('AudioContext', FakeContext)
  vi.stubGlobal('OfflineAudioContext', FakeOffline)
  vi.stubGlobal('fetch', async (url: string) => {
    fetched.push(url)
    return new Response(url.replace('/audio/', '').replace('.mp3', ''))
  })
})
afterEach(() => {
  resetClipPlayer()
  vi.unstubAllGlobals()
})

describe('clip player', () => {
  it('decodes clips in advance, once each, and plays them from memory', async () => {
    preloadClips(['ko_kai', 'kho_khai', 'ko_kai'])
    await vi.waitFor(() => expect(fetched).toHaveLength(2))
    expect(await playClip('ko_kai')).toBe(true)
    expect(await playClip('kho_khai')).toBe(true)
    expect(fetched).toHaveLength(2)
    expect(sources.map(s => s.id)).toEqual(['ko_kai', 'kho_khai'])
  })

  it('stops the last clip when the next starts, so fast typing never layers sounds', async () => {
    await playClip('ko_kai')
    await playClip('kho_khai')
    expect(sources.map(s => [s.id, s.stopped])).toEqual([['ko_kai', true], ['kho_khai', false]])
    stopClip()
    expect(sources[1]!.stopped).toBe(true)
  })

  it('drops a clip still loading when a newer one is asked for', async () => {
    const first = playClip('ko_kai')
    const second = playClip('kho_khai')
    await Promise.all([first, second])
    expect(sources.map(s => s.id)).toEqual(['kho_khai'])
  })

  it('hands back to <audio> when a clip can\'t be decoded, and tries it again next time', async () => {
    decodeOk = false
    expect(await playClip('ko_kai')).toBe(false)
    await vi.waitFor(() => expect(cachedClips()).toEqual([]))
    decodeOk = true
    expect(await playClip('ko_kai')).toBe(true)
  })

  it('hands back to <audio> where there is no Web Audio', async () => {
    vi.stubGlobal('AudioContext', undefined)
    expect(await playClip('ko_kai')).toBe(false)
    preloadClips(['ko_kai'])
    expect(fetched).toEqual([])
  })

  it('starts each clip at the voice, skipping silence an MP3 starts with', async () => {
    await playClip('quiet-ko_kai')
    expect(sources[0]!.offset).toBeCloseTo(0.09, 3)
    await playClip('ko_kai')
    expect(sources[1]!.offset).toBe(0)
    // A clip silent for longer than 0.3 s is left as it is.
    const silent = { sampleRate: 48000, getChannelData: () => new Float32Array(48000) } as unknown as AudioBuffer
    expect(voiceStart(silent)).toBe(0)
  })

  it('keeps only the most recently used clips in memory', async () => {
    preloadClips(Array.from({ length: CLIP_CACHE_SIZE + 5 }, (_, i) => `clip-${i}`))
    await playClip('clip-10') // used again: kept
    expect(cachedClips()).toHaveLength(CLIP_CACHE_SIZE)
    expect(cachedClips()).not.toContain('clip-0')
    expect(cachedClips()).toContain('clip-10')
    expect(cachedClips().at(-1)).toBe('clip-10')
  })
})
