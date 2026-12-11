import { afterEach, describe, expect, it, vi } from 'vitest'
import type { RouteLocationNormalizedLoaded } from 'vue-router'
import { syllables } from '#content/syllables'
import { newId } from '~/utils/id'
import { itemLabel } from '~/utils/itemLabel'
import { formatFor, quickQuestions } from '~/utils/quickQuiz'
import { seeded } from '~/utils/random'
import { idOfSlug, slugOf } from '~/utils/slugs'
import { debounce, loadStored, removeStored, saveStored, setAside } from '~/utils/storage'
import { unitCrumb } from '~/utils/unitCrumb'

// Stage 6.1: the small utilities the components lean on.

afterEach(() => {
  vi.unstubAllGlobals()
  vi.useRealTimers()
})

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/

describe('newId', () => {
  it('makes a UUID, also where crypto.randomUUID is missing (a LAN address in development)', () => {
    expect(newId()).toMatch(UUID)
    vi.stubGlobal('crypto', {})
    const ids = new Set(Array.from({ length: 20 }, newId))
    expect([...ids].every(id => UUID.test(id))).toBe(true)
    expect(ids.size).toBe(20)
  })
})

describe('itemLabel', () => {
  it('gives the Thai and romanisation of a letter, vowel or syllable, and the id for anything else', () => {
    expect(itemLabel('ko_kai')).toEqual({ thai: 'ก', roman: 'gɔɔ gài' })
    expect(itemLabel('sara_aa').thai).toContain('า')
    const s = syllables[0]!
    expect(itemLabel(s.id)).toEqual({ thai: s.thai, roman: s.roman })
    expect(itemLabel('nope')).toEqual({ thai: '', roman: 'nope' })
  })
})

describe('slugs', () => {
  it('turns ids into address slugs and back', () => {
    expect(slugOf('ko_kai')).toBe('ko-kai')
    expect(idOfSlug('ko-kai')).toBe('ko_kai')
  })
})

describe('unitCrumb', () => {
  const t = (key: string, params?: Record<string, unknown>) => `${key} ${params?.n ?? ''}`.trim()
  const route = (set: string) => ({ params: { set } }) as unknown as RouteLocationNormalizedLoaded
  it('names the unit in the address', () => {
    expect(unitCrumb(route('set-1'), t)).toBe('lessons.unit.set 1')
    expect(unitCrumb(route('vowels-a'), t)).toBe('lessons.unit.vowelSet A')
    expect(unitCrumb(route('nope'), t)).toBe('')
  })
})

describe('quickQuiz formats', () => {
  it('asks vowels their sound, and mixes the formats for letters', () => {
    expect(formatFor('sara_aa')).toBe('vowelSound')
    const rng = seeded(1)
    const formats = new Set(Array.from({ length: 30 }, () => formatFor('ko_kai', rng)))
    expect(formats).toEqual(new Set(['letterName', 'nameLetter', 'letterClass']))
  })

  it('makes a question for each letter or vowel, skipping anything else', () => {
    const qs = quickQuestions(['ko_kai', 'nope', 'sara_aa'], ['ko_kai', 'kho_khai', 'kho_khwai', 'ngo_ngu', 'sara_aa', 'sara_a'], seeded(2))
    expect(qs.map(q => q.itemId)).toEqual(['ko_kai', 'sara_aa'])
    expect(qs[1]!.format).toBe('vowelSound')
    expect(quickQuestions(['ko_kai'], ['ko_kai', 'kho_khai'], seeded(3), 'letterClass')[0]!.format).toBe('letterClass')
  })
})

describe('storage', () => {
  function fakeStorage(o: { failWrites?: boolean, failAll?: boolean } = {}) {
    const items = new Map<string, string>()
    const guard = () => {
      if (o.failAll) throw new Error('blocked')
    }
    const localStorage = {
      getItem: (k: string) => (guard(), items.get(k) ?? null),
      setItem: (k: string, v: string) => {
        guard()
        if (o.failWrites) throw new Error('full')
        items.set(k, v)
      },
      removeItem: (k: string) => (guard(), items.delete(k)),
    }
    vi.stubGlobal('window', { localStorage })
    return items
  }

  it('saves and loads an object with its schema version', () => {
    const items = fakeStorage()
    expect(saveStored('settings', 2, { a: 1 })).toBe(true)
    expect(JSON.parse(items.get('tag:v1:settings')!)).toEqual({ schemaVersion: 2, data: { a: 1 } })
    expect(loadStored('settings', 2)).toEqual({ a: 1 })
    expect(loadStored('missing', 2)).toBeNull()
    removeStored('settings')
    expect(items.has('tag:v1:settings')).toBe(false)
  })

  it('migrates an older version, and sets aside what it can\'t read or migrate', () => {
    const items = fakeStorage()
    saveStored('settings', 1, { old: true })
    expect(loadStored('settings', 2, (d, from) => ({ ...(d as object), from }))).toEqual({ old: true, from: 1 })
    expect(loadStored('settings', 2)).toBeNull()
    expect(items.has('tag:v1:settings')).toBe(false)
    expect([...items.keys()].some(k => k.startsWith('tag:v1:backup:settings:'))).toBe(true)

    items.set('tag:v1:progress', 'not json')
    expect(loadStored('progress', 1)).toBeNull()
    items.set('tag:v1:progress', JSON.stringify({ data: {} }))
    expect(loadStored('progress', 1)).toBeNull()
    saveStored('progress', 1, { a: 1 })
    setAside('progress')
    expect(items.has('tag:v1:progress')).toBe(false)
  })

  it('carries on from memory when storage is full or blocked', () => {
    fakeStorage({ failWrites: true })
    expect(saveStored('settings', 1, {})).toBe(false)
    fakeStorage({ failAll: true })
    expect(loadStored('settings', 1)).toBeNull()
    expect(() => removeStored('settings')).not.toThrow()
    expect(() => setAside('settings')).not.toThrow()
  })
})

describe('debounce', () => {
  it('runs once after the last call, or at once when flushed', () => {
    vi.useFakeTimers()
    const calls: number[] = []
    const run = debounce((n: number) => calls.push(n), 300)
    run(1)
    run(2)
    vi.advanceTimersByTime(299)
    expect(calls).toEqual([])
    vi.advanceTimersByTime(1)
    expect(calls).toEqual([2])
    run(3)
    run.flush()
    run.flush()
    expect(calls).toEqual([2, 3])
    vi.advanceTimersByTime(300)
    expect(calls).toEqual([2, 3])
  })
})
