import { SOUND_BACKSTOP_MS } from './playInTurn'
/**
 * Plays recorded clips through the Web Audio API, from clips decoded in advance.
 *
 * An <audio> element starts every clip from scratch: fetch, decode, then start a media pipeline, about
 * 50–100 ms on a phone before any sound. Typing needs the name as the key comes up, so a typing step decodes
 * its clips first (`preloadClips`) and each one then starts at once from memory. Bluetooth adds its own delay,
 * which no web page can remove; saying each name as its key comes up, not after, hides most of it.
 *
 * - Clips are decoded with an OfflineAudioContext, which needs no click or key press, so a step can preload
 *   before the learner does anything. An AudioBuffer plays in any context.
 * - The playing context is created and resumed by a click or key press (`unlockClipsOnInput`): a clip can
 *   start up to a second later (while the speakers wake), when Safari would no longer allow it.
 * - On an iPhone, Web Audio is silenced by the ring/silent switch, unlike <audio>; the audio session is set to
 *   playback (Safari 16.4+) so the clips are heard as before.
 * - Without Web Audio, or if a clip can't be decoded, `playClip` returns false and the caller uses <audio>.
 * - Playback starts at the voice: clips are trimmed when made (scripts/voices/audio.ts), but an MP3 starts with
 *   about 50 ms of encoder padding, which only some browsers skip, so any silence left is skipped here too.
 * - It keeps the most recently used clips only, so a long session doesn't fill memory (a decoded clip is about
 *   200 KB).
 */

/** Decoded clips kept in memory. */
export const CLIP_CACHE_SIZE = 120

type Ctx = AudioContext
type AnyWindow = typeof globalThis & {
  AudioContext?: typeof AudioContext
  webkitAudioContext?: typeof AudioContext
  OfflineAudioContext?: typeof OfflineAudioContext
  webkitOfflineAudioContext?: typeof OfflineAudioContext
}

const g = globalThis as AnyWindow
/** A decoded clip and where its voice starts, in seconds. */
interface Decoded {
  buffer: AudioBuffer
  start: number
}

/** Quieter than this is silence (-50 dB), as in scripts/voices/audio.ts. */
const SILENCE = 10 ** (-50 / 20)
/** Kept before the voice, so its first sound isn't clipped. */
const KEEP_S = 0.01
/** Never skip more than this: a clip that is quiet for longer is left as it is. */
const MAX_SKIP_S = 0.3

/** Where the voice starts: the first sample above silence, less a few milliseconds. */
export function voiceStart(buffer: AudioBuffer): number {
  const data = buffer.getChannelData(0)
  const limit = Math.min(data.length, Math.round(MAX_SKIP_S * buffer.sampleRate))
  let i = 0
  while (i < limit && Math.abs(data[i]!) < SILENCE) i++
  if (i >= limit) return 0
  return Math.max(0, i / buffer.sampleRate - KEEP_S)
}

const cache = new Map<string, Promise<Decoded | null>>()
let ctx: Ctx | null = null
let decoder: OfflineAudioContext | null = null
let current: AudioBufferSourceNode | null = null
/** Counts play and stop requests, so a clip still loading when a newer sound starts is dropped. */
let latest = 0

export function clipUrl(id: string): string {
  return `/audio/${id}.mp3`
}

/** Web Audio can play here. */
export function webAudioAvailable(): boolean {
  return !!(g.AudioContext ?? g.webkitAudioContext) && !!(g.OfflineAudioContext ?? g.webkitOfflineAudioContext)
}

function getDecoder(): OfflineAudioContext | null {
  if (decoder) return decoder
  const Offline = g.OfflineAudioContext ?? g.webkitOfflineAudioContext
  if (!Offline) return null
  try {
    // The length and rate only matter for rendering, which never happens here; 48 kHz is most devices' rate.
    decoder = new Offline(1, 1, 48000)
  }
  catch {
    decoder = null
  }
  return decoder
}

function getContext(): Ctx | null {
  if (ctx) return ctx
  const AC = g.AudioContext ?? g.webkitAudioContext
  if (!AC) return null
  try {
    // Heard with the ring switch on silent, like <audio> (iPhone).
    const session = (navigator as Navigator & { audioSession?: { type: string } }).audioSession
    if (session) session.type = 'playback'
    ctx = new AC({ latencyHint: 'interactive' })
  }
  catch {
    ctx = null
  }
  return ctx
}

async function decode(id: string): Promise<Decoded | null> {
  const d = getDecoder()
  if (!d) return null
  // A fetch or decode that never settles counts as failed after SOUND_BACKSTOP_MS (Stage 6.5.1), so it isn't kept
  // as a clip that's always loading: load() forgets a failed clip, and it's tried again next time.
  let timer: ReturnType<typeof setTimeout> | undefined
  const giveUp = new Promise<null>(resolve => (timer = setTimeout(() => resolve(null), SOUND_BACKSTOP_MS)))
  const work = (async () => {
    const res = await fetch(clipUrl(id))
    if (!res.ok) return null
    const buffer = await d.decodeAudioData(await res.arrayBuffer())
    return { buffer, start: voiceStart(buffer) }
  })().catch(() => null)
  try {
    return await Promise.race([work, giveUp])
  }
  finally {
    clearTimeout(timer)
  }
}

/** The clip, decoded: from memory, or fetched and decoded now. Marks it as just used. */
function load(id: string): Promise<Decoded | null> {
  let p = cache.get(id)
  if (p) cache.delete(id)
  else {
    const decoding = decode(id)
    p = decoding
    // A failed clip isn't remembered, so it's tried again next time (it may have been a dropped connection).
    void decoding.then((b) => {
      if (!b && cache.get(id) === decoding) cache.delete(id)
    })
  }
  cache.set(id, p)
  while (cache.size > CLIP_CACHE_SIZE) cache.delete(cache.keys().next().value!)
  return p
}

let listening = false
function unlock() {
  const c = getContext()
  if (c && c.state !== 'running') void c.resume().catch(() => {})
}

/** Start the playing context on the next click or key press (and again after it's suspended, e.g. a hidden tab). */
export function unlockClipsOnInput(): void {
  if (listening || typeof window === 'undefined' || !webAudioAvailable()) return
  listening = true
  // Capture, so a game that stops a key event still counts. On phones only the end of a tap lets audio start.
  for (const type of ['pointerup', 'keydown'] as const) window.addEventListener(type, unlock, { capture: true, passive: true })
}

/** Decode these clips now, so each plays at once when it's needed. */
export function preloadClips(ids: Iterable<string>): void {
  if (!webAudioAvailable()) return
  for (const id of new Set(ids)) {
    if (!cache.has(id)) void load(id)
  }
}

/** Stops the clip playing now, if any. */
export function stopClip(): void {
  latest += 1
  if (!current) return
  try {
    current.stop()
  }
  catch { /* already ended */ }
  current = null
}

/**
 * Play a clip. Resolves true once it has started (or was overtaken by a newer sound while loading), false if
 * Web Audio can't play it (the caller then uses an <audio> element). Call from a click or key handler, or soon
 * after one, so the browser lets sound start.
 */
export async function playClip(id: string): Promise<boolean> {
  if (!webAudioAvailable()) return false
  const c = getContext()
  if (!c) return false
  stopClip()
  const mine = latest
  // Resume first, while still inside the click or key press that asked for the sound.
  const resumed = c.state === 'running' ? Promise.resolve() : c.resume()
  const clip = await load(id)
  if (!clip) return false
  try {
    await resumed
  }
  catch {
    return false
  }
  if (mine !== latest) return true
  if (c.state !== 'running') return false
  const source = c.createBufferSource()
  source.buffer = clip.buffer
  source.connect(c.destination)
  source.onended = () => {
    if (current === source) current = null
  }
  source.start(0, clip.start)
  current = source
  return true
}

/**
 * Resolves when the clip playing now has finished, or been stopped (at once if none is playing). Used to play
 * a card's sounds one after another (Stage 6.3).
 */
export function clipFinished(): Promise<void> {
  const source = current
  if (!source) return Promise.resolve()
  return new Promise(resolve => source.addEventListener('ended', () => resolve(), { once: true }))
}

/** For tests: forget everything. */
export function resetClipPlayer(): void {
  stopClip()
  cache.clear()
  void ctx?.close().catch(() => {})
  ctx = null
  decoder = null
}

/** For tests: which clips are in memory, least recently used first. */
export function cachedClips(): string[] {
  return [...cache.keys()]
}
