// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { itemForChar, spokenText } from '#content/audio'
import { keyNames } from '#content/keyNames'
import { vowelById } from '#content/vowels'
import { KEDMANEE_ROWS } from '~/utils/kedmanee'
import { IDLE_MS, WAKE_MS, holdKeepAwake, keepAwakeReady, keepAwakeState, resetKeepAwake, setKeepAwakeEnabled } from '~/utils/keepAwake'

describe('spoken names for keys', () => {
  const thai = KEDMANEE_ROWS.flat().flatMap(k => [k[1], k[2]]).filter(c => /[฀-๿]/.test(c))

  it('gives every Thai character on the keyboard something to say', () => {
    const silent = thai.filter(c => !itemForChar(c) || !spokenText(itemForChar(c)!))
    expect(silent).toEqual([])
  })

  it('says vowel signs as their vowel, and marks by name', () => {
    expect(itemForChar('ก')).toBe('ko_kai')
    expect(itemForChar('า')).toBe('sara_aa')
    expect(spokenText(itemForChar('า')!)).toBe('สะหระ อา')
    expect(spokenText(itemForChar('่')!)).toBe('ไม้เอก')
    expect(spokenText(itemForChar('๕')!)).toBe('ห้า')
    expect(spokenText(itemForChar(' ')!)).toBe('เว้นวรรค')
  })

  it('tells ใ and ไ apart by their full names', () => {
    expect(spokenText('sara_ai_maimuan')).toBe('สะหระ ใอ ไม้ม้วน')
    expect(spokenText('sara_ai_maimalai')).toBe('สะหระ ไอ ไม้มลาย')
  })

  it('respells sara so voices read sà-rà, never sà (pool)', () => {
    const vowelIds = [...vowelById.keys()].filter(id => vowelById.get(id)!.position.length)
    const spoken = vowelIds.map(id => spokenText(id)!)
    expect(spoken.every(t => t.startsWith('สะหระ '))).toBe(true)
    expect(spoken.some(t => t.includes('สระ'))).toBe(false)
  })

  it('writes sara as สระ, joined to the vowel, for the AI recordings, which read สะหระ as sà-hà-rà', () => {
    expect(spokenText('sara_aa', 'recording')).toBe('สระอา')
    expect(spokenText('sara_ai_maimuan', 'recording')).toBe('สระใอ ไม้ม้วน')
    const vowelIds = [...vowelById.keys()].filter(id => vowelById.get(id)!.position.length)
    expect(vowelIds.every(id => !spokenText(id, 'recording')!.includes('สะหระ'))).toBe(true)
  })

  it('points vowel signs at real vowels and has no duplicate characters', () => {
    for (const k of keyNames) if (!k.thai) expect(vowelById.has(k.id), k.id).toBe(true)
    expect(new Set(keyNames.map(k => k.char)).size).toBe(keyNames.length)
  })
})

describe('keep speakers awake', () => {
  class FakeContext {
    state = 'suspended'
    static made = 0
    constructor() { FakeContext.made += 1 }
    createOscillator() { return { frequency: { value: 0 }, connect: (n: unknown) => n, start() {} } }
    createGain() { return { gain: { value: 0 }, connect: (n: unknown) => n } }
    get destination() { return {} }
    resume() { this.state = 'running'; return Promise.resolve() }
    suspend() { this.state = 'suspended'; return Promise.resolve() }
    close() { return Promise.resolve() }
  }
  const press = () => window.dispatchEvent(new KeyboardEvent('keydown', { key: 'a' }))

  beforeEach(() => {
    vi.useFakeTimers()
    vi.stubGlobal('AudioContext', FakeContext)
    resetKeepAwake()
  })
  afterEach(() => {
    resetKeepAwake()
    vi.unstubAllGlobals()
    vi.useRealTimers()
  })

  it('starts on input only while something that plays sound is on screen', () => {
    press()
    expect(keepAwakeState().running).toBe(false)
    const release = holdKeepAwake()
    press()
    expect(keepAwakeState().running).toBe(true)
    release()
    vi.advanceTimersByTime(2000)
    expect(keepAwakeState().running).toBe(false)
  })

  it('keeps running when one sound component replaces another (between lesson steps)', () => {
    const first = holdKeepAwake()
    press()
    first()
    const second = holdKeepAwake()
    vi.advanceTimersByTime(5000)
    expect(keepAwakeState().running).toBe(true)
    second()
  })

  it('stops after 2 minutes without input, and when switched off', () => {
    const release = holdKeepAwake()
    press()
    vi.advanceTimersByTime(IDLE_MS + 10)
    expect(keepAwakeState().running).toBe(false)
    press()
    expect(keepAwakeState().running).toBe(true)
    setKeepAwakeEnabled(false)
    expect(keepAwakeState().running).toBe(false)
    press()
    expect(keepAwakeState().running).toBe(false)
    release()
  })

  it('makes only the first sound after starting wait for the speakers to wake', async () => {
    const release = holdKeepAwake()
    press()
    let ready = false
    void keepAwakeReady().then(() => (ready = true))
    await vi.advanceTimersByTimeAsync(WAKE_MS / 2)
    expect(ready).toBe(false)
    await vi.advanceTimersByTimeAsync(WAKE_MS)
    expect(ready).toBe(true)
    let again = false
    void keepAwakeReady().then(() => (again = true))
    await vi.advanceTimersByTimeAsync(0)
    expect(again).toBe(true)
    release()
  })
})
