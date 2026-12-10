/**
 * The audio latency test's arithmetic (/review/latency, Stage 5.4.3): finding a click in the microphone's
 * recording, and summarising rounds of clicks. The page plays each click at a known time on the audio clock and
 * records the microphone on the same clock, so the time from one to the other is the whole round trip:
 * the phone's output, any Bluetooth, the speaker, the air, and the microphone.
 */

/** A block of microphone samples, starting at `frame` on the audio clock. */
export interface Chunk {
  frame: number
  samples: Float32Array
}

/** Samples from `from` to `to` seconds on the audio clock, as one array, with the time of the first. */
export function between(chunks: readonly Chunk[], sampleRate: number, from: number, to: number): { start: number, samples: Float32Array } {
  const first = Math.floor(from * sampleRate)
  const last = Math.ceil(to * sampleRate)
  const out = new Float32Array(Math.max(0, last - first))
  for (const c of chunks) {
    const end = c.frame + c.samples.length
    if (end <= first || c.frame >= last) continue
    for (let i = Math.max(c.frame, first); i < Math.min(end, last); i++) out[i - first] = c.samples[i - c.frame]!
  }
  return { start: first / sampleRate, samples: out }
}

/** The loudest sample in a stretch (its absolute value). */
export function peak(samples: Float32Array): number {
  let p = 0
  for (const s of samples) p = Math.max(p, Math.abs(s))
  return p
}

/**
 * When the click arrived: the first sample in `from`–`to` louder than `threshold`, in seconds on the audio clock,
 * or null if nothing was that loud (not heard).
 */
export function onset(chunks: readonly Chunk[], sampleRate: number, from: number, to: number, threshold: number): number | null {
  const { start, samples } = between(chunks, sampleRate, from, to)
  const i = samples.findIndex(s => Math.abs(s) > threshold)
  return i < 0 ? null : start + i / sampleRate
}

/** How loud a click must be to count: well above the room's noise just before it, and never below 2%. */
export function threshold(noisePeak: number): number {
  return Math.max(0.02, noisePeak * 4)
}

export interface Round {
  /** Round trip of each click heard, in milliseconds. */
  heard: number[]
  /** Clicks not heard. */
  missed: number
}

export interface Summary {
  median: number
  min: number
  max: number
}

export function summarise(ms: readonly number[]): Summary | null {
  if (!ms.length) return null
  const sorted = [...ms].sort((a, b) => a - b)
  const mid = Math.floor(sorted.length / 2)
  const median = sorted.length % 2 ? sorted[mid]! : (sorted[mid - 1]! + sorted[mid]!) / 2
  return { median: Math.round(median), min: Math.round(sorted[0]!), max: Math.round(sorted.at(-1)!) }
}
