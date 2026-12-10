import { describe, expect, it } from 'vitest'
import { between, type Chunk, onset, peak, summarise, threshold } from '~/utils/latency'

const RATE = 48000
/** A recording in 128-sample blocks, as the worklet sends it: quiet noise, with a click at `clickAt` seconds. */
function recording(seconds: number, clickAt: number | null, noise = 0.005): Chunk[] {
  const chunks: Chunk[] = []
  for (let frame = 0; frame < seconds * RATE; frame += 128) {
    const samples = new Float32Array(128).map((_, i) => {
      const t = (frame + i) / RATE
      const inClick = clickAt !== null && t >= clickAt && t < clickAt + 0.01
      return inClick ? 0.5 : (Math.sin(frame + i) * noise)
    })
    chunks.push({ frame, samples })
  }
  return chunks
}

describe('the audio latency test', () => {
  it('finds when a click came back, to the sample', () => {
    const chunks = recording(2, 0.8125)
    const noise = peak(between(chunks, RATE, 0.25, 0.48).samples)
    const back = onset(chunks, RATE, 0.5, 1.9, threshold(noise))
    expect(back! - 0.5).toBeCloseTo(0.3125, 4) // a 312.5 ms round trip
  })

  it('reports a click that never came back as not heard', () => {
    const chunks = recording(2, null)
    const noise = peak(between(chunks, RATE, 0.25, 0.48).samples)
    expect(onset(chunks, RATE, 0.5, 1.9, threshold(noise))).toBeNull()
  })

  it('needs a click well above the room\'s noise', () => {
    expect(threshold(0)).toBe(0.02)
    expect(threshold(0.1)).toBeCloseTo(0.4)
  })

  it('reads a stretch across blocks, with silence where nothing was recorded', () => {
    const chunks = recording(1, null, 0).map(c => ({ ...c, samples: c.samples.fill(0.1) }))
    const { start, samples } = between(chunks, RATE, 0.5, 1.5)
    expect(start).toBe(0.5)
    expect(samples.length).toBe(RATE)
    expect(samples[0]).toBeCloseTo(0.1)
    expect(samples.at(-1)).toBe(0) // after the recording ended
  })

  it('summarises a round by its typical (median) time and range', () => {
    expect(summarise([520, 480, 610, 500])).toEqual({ median: 510, min: 480, max: 610 })
    expect(summarise([300, 900, 310])).toEqual({ median: 310, min: 300, max: 900 })
    expect(summarise([])).toBeNull()
  })
})
