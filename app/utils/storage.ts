/**
 * Browser storage for stores. Every read and write is guarded: storage can be blocked, full or missing,
 * and the app then simply runs from memory. Each saved object carries a schema version for migrations.
 */
const PREFIX = 'tag:v1:'

interface Envelope<T> {
  schemaVersion: number
  data: T
}

export function loadStored<T>(key: string, version: number, migrate?: (data: unknown, from: number) => T | null): T | null {
  try {
    const raw = window.localStorage.getItem(PREFIX + key)
    if (!raw) return null
    const parsed = JSON.parse(raw) as Partial<Envelope<unknown>>
    if (typeof parsed !== 'object' || parsed === null || typeof parsed.schemaVersion !== 'number') throw new Error('bad envelope')
    if (parsed.schemaVersion === version) return parsed.data as T
    const migrated = migrate?.(parsed.data, parsed.schemaVersion) ?? null
    if (migrated === null) throw new Error('no migration')
    return migrated
  }
  catch {
    backUp(key)
    return null
  }
}

export function saveStored<T>(key: string, version: number, data: T): boolean {
  try {
    const envelope: Envelope<T> = { schemaVersion: version, data }
    window.localStorage.setItem(PREFIX + key, JSON.stringify(envelope))
    return true
  }
  catch {
    return false
  }
}

export function removeStored(key: string) {
  try {
    window.localStorage.removeItem(PREFIX + key)
  }
  catch {
    // storage unavailable: nothing to remove
  }
}

/** Data that fails validation is set aside, never deleted. */
export function setAside(key: string) {
  backUp(key)
}

function backUp(key: string) {
  try {
    const raw = window.localStorage.getItem(PREFIX + key)
    if (raw) window.localStorage.setItem(`${PREFIX}backup:${key}:${Date.now()}`, raw)
    window.localStorage.removeItem(PREFIX + key)
  }
  catch {
    // storage unavailable
  }
}

/** A debounced function with `flush()`, which runs a pending call now (used when the page is closing). */
export type Debounced<A extends unknown[]> = ((...args: A) => void) & { flush: () => void }

/** Runs `fn` once calls have stopped for `ms`, with the last call's arguments. */
export function debounce<A extends unknown[]>(fn: (...args: A) => void, ms: number): Debounced<A> {
  let timer: ReturnType<typeof setTimeout> | undefined
  let pending: A | undefined
  const run = (...args: A) => {
    clearTimeout(timer)
    pending = args
    timer = setTimeout(() => {
      pending = undefined
      fn(...args)
    }, ms)
  }
  run.flush = () => {
    if (!pending) return
    clearTimeout(timer)
    const args = pending
    pending = undefined
    fn(...args)
  }
  return run
}
