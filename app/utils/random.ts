/** A random source. Pass `seeded(n)` in tests for repeatable results. */
export type Rng = () => number

/** Mulberry32: small, fast, deterministic. */
export function seeded(seed: number): Rng {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6D2B79F5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export function shuffle<T>(items: readonly T[], rng: Rng = Math.random): T[] {
  const a = items.slice()
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1))
    ;[a[i], a[j]] = [a[j]!, a[i]!]
  }
  return a
}

/**
 * The same items in a random order with no item twice running, whenever that's possible (it isn't when one
 * item is more than half of them: then they're as spread out as they can be). Stage 6.3: questions built from
 * a fixed mix (half the lesson's own item) were shuffled, so the same one could come three times running.
 */
export function spreadOut<T>(items: readonly T[], rng: Rng = Math.random): T[] {
  const left = new Map<T, number>()
  for (const item of items) left.set(item, (left.get(item) ?? 0) + 1)
  const out: T[] = []
  for (let remaining = items.length; remaining > 0; remaining--) {
    const last = out.at(-1)
    const open = [...left].filter(([, n]) => n > 0)
    const [most, mostLeft] = open.reduce((a, b) => (b[1] > a[1] ? b : a))
    // An item that is more than half of what's left must go now, or it can't be kept apart later.
    const fresh = mostLeft * 2 > remaining && most !== last
      ? [most]
      : open.filter(([item]) => item !== last).flatMap(([item, n]) => Array.from({ length: n }, () => item))
    const next = pick(fresh.length ? fresh : open.map(([item]) => item), rng)
    out.push(next)
    left.set(next, left.get(next)! - 1)
  }
  return out
}

export function pick<T>(items: readonly T[], rng: Rng = Math.random): T {
  if (items.length === 0) throw new Error('pick() needs at least one item')
  return items[Math.floor(rng() * items.length)]!
}
