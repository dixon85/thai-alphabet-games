import { describe, expect, it, vi } from 'vitest'
import { createShortcutRegistry, focusOwnsKey, isAnyKey, isTextField, shortcutOf } from '~/utils/shortcuts'
import { playInTurn } from '~/utils/playInTurn'
import { validatePersonalSettings } from '~/utils/progressFile'

// Stage 6.3: one set of keyboard shortcuts for lessons and games.

const key = (code: string, k = '', mods: Partial<Record<'shiftKey' | 'ctrlKey' | 'metaKey' | 'altKey', boolean>> = {}) => ({
  code,
  key: k,
  shiftKey: false,
  ctrlKey: false,
  metaKey: false,
  altKey: false,
  ...mods,
})

/** A stand-in for a focused element: `matches` lists the selectors it sits inside. */
const el = (tagName: string, matches: string[] = [], isContentEditable = false) => ({
  tagName,
  isContentEditable,
  closest: (selector: string) => (selector.split(',').some(s => matches.includes(s.trim())) ? {} : null),
})

describe('shortcutOf', () => {
  it('reads keys by position, so they work with the Thai layout on', () => {
    // With Kedmanee on, the R key types พ and the 1 key types ๅ.
    expect(shortcutOf(key('KeyR', 'พ'))).toEqual({ kind: 'play' })
    expect(shortcutOf(key('Digit1', 'ๅ'))).toEqual({ kind: 'choice', n: 1 })
    expect(shortcutOf(key('Numpad4', '4'))).toEqual({ kind: 'choice', n: 4 })
  })
  it('knows Enter, the arrows and ?', () => {
    expect(shortcutOf(key('Enter', 'Enter'))).toEqual({ kind: 'enter' })
    expect(shortcutOf(key('NumpadEnter', 'Enter'))).toEqual({ kind: 'enter' })
    expect(shortcutOf(key('ArrowLeft', 'ArrowLeft'))).toEqual({ kind: 'previous' })
    expect(shortcutOf(key('ArrowRight', 'ArrowRight'))).toEqual({ kind: 'next' })
    expect(shortcutOf(key('Slash', '?', { shiftKey: true }))).toEqual({ kind: 'help' })
    // German layout: ? is Shift + ß.
    expect(shortcutOf(key('Minus', '?', { shiftKey: true }))).toEqual({ kind: 'help' })
  })
  it('leaves Ctrl, Alt and ⌘ combinations (Alt + ← is Back), Shift + other keys, and everything else', () => {
    expect(shortcutOf(key('ArrowLeft', 'ArrowLeft', { altKey: true }))).toBeNull()
    expect(shortcutOf(key('KeyR', 'r', { ctrlKey: true }))).toBeNull()
    expect(shortcutOf(key('KeyR', 'r', { metaKey: true }))).toBeNull()
    expect(shortcutOf(key('KeyR', 'R', { shiftKey: true }))).toBeNull()
    expect(shortcutOf(key('Space', ' '))).toBeNull()
    expect(shortcutOf(key('Digit0', '0'))).toBeNull()
    expect(shortcutOf(key('KeyD', 'd'))).toBeNull()
  })
})

describe('isAnyKey', () => {
  it('counts ordinary keys, not modifiers, Tab, Escape, F-keys, R or ?', () => {
    for (const [code, k] of [['KeyD', 'd'], ['Space', ' '], ['Enter', 'Enter'], ['Digit1', '1'], ['ArrowRight', 'ArrowRight']]) expect(isAnyKey(key(code!, k)), code).toBe(true)
    for (const [code, k] of [['ShiftLeft', 'Shift'], ['Tab', 'Tab'], ['Escape', 'Escape'], ['F5', 'F5'], ['KeyR', 'r'], ['Slash', '?']]) expect(isAnyKey(key(code!, k, { shiftKey: k === '?' })), code).toBe(false)
    expect(isAnyKey(key('KeyC', 'c', { ctrlKey: true }))).toBe(false)
  })
})

describe('focusOwnsKey', () => {
  it('leaves every key to text fields', () => {
    expect(isTextField(el('INPUT'))).toBe(true)
    expect(isTextField(el('DIV', [], true))).toBe(true)
    expect(focusOwnsKey(el('TEXTAREA'), 'play')).toBe(true)
  })
  it('leaves Enter and Space on a focused button or link to it', () => {
    expect(focusOwnsKey(el('BUTTON', ['button']), 'enter', 'Enter')).toBe(true)
    expect(focusOwnsKey(el('A', ['a[href]']), 'any', ' ')).toBe(true)
    expect(focusOwnsKey(el('BUTTON', ['button']), 'play', 'r')).toBe(false)
    expect(focusOwnsKey(el('BUTTON', ['button']), 'choice', '1')).toBe(false)
  })
  it('leaves the arrows to radio groups, sliders, tabs and lists', () => {
    expect(focusOwnsKey(el('INPUT'), 'next')).toBe(true)
    expect(focusOwnsKey(el('DIV', ['[role="radiogroup"]']), 'previous')).toBe(true)
    expect(focusOwnsKey(el('DIV'), 'next')).toBe(false)
    expect(focusOwnsKey(null, 'enter')).toBe(false)
  })
})

describe('the shortcut registry', () => {
  const press = (code: string, k = '', target: unknown = el('BODY')) => {
    const e = { ...key(code, k), repeat: false, defaultPrevented: false, target: target as EventTarget, preventDefault: vi.fn() }
    return e
  }
  const setup = (opts: { on?: boolean, typing?: boolean } = {}) => createShortcutRegistry({ isOn: () => opts.on ?? true, typing: () => opts.typing ?? false })

  it('gives the newest screen the first say, and stops the key there', () => {
    const r = setup()
    const lesson = vi.fn()
    const next = vi.fn()
    r.register({ enter: lesson })
    r.register({ enter: next })
    const e = press('Enter', 'Enter')
    expect(r.handle(e)).toBe(true)
    expect(next).toHaveBeenCalledOnce()
    expect(lesson).not.toHaveBeenCalled()
    expect(e.preventDefault).toHaveBeenCalled()
  })
  it('passes a key on when a screen returns false, then to "any key"', () => {
    const r = setup()
    const next = vi.fn()
    // A quiz already answered: 1 isn't an answer now, so it moves on, as any key does.
    r.register({ any: next })
    r.register({ choice: () => false })
    expect(r.handle(press('Digit1', '1'))).toBe(true)
    expect(next).toHaveBeenCalledOnce()
  })
  it('keeps R and ? out of "any key", so R replays while Next waits', () => {
    const r = setup()
    const next = vi.fn()
    const play = vi.fn()
    r.register({ play })
    r.register({ any: next })
    r.handle(press('KeyR', 'r'))
    expect(play).toHaveBeenCalledOnce()
    expect(next).not.toHaveBeenCalled()
  })
  it('skips screens that are switched off, and unregisters', () => {
    const r = setup()
    const a = vi.fn()
    const off = r.register({ enter: a }, () => false)
    expect(r.handle(press('Enter', 'Enter'))).toBe(false)
    off()
    expect(r.size()).toBe(0)
  })
  it('does nothing while shortcuts are off in Settings, while typing, on repeats, or after another handler', () => {
    const a = vi.fn()
    for (const r of [setup({ on: false }), setup({ typing: true })]) {
      r.register({ enter: a, any: a })
      expect(r.handle(press('Enter', 'Enter'))).toBe(false)
    }
    const r = setup()
    r.register({ enter: a })
    expect(r.handle({ ...press('Enter', 'Enter'), repeat: true })).toBe(false)
    expect(r.handle({ ...press('Enter', 'Enter'), defaultPrevented: true })).toBe(false)
    expect(a).not.toHaveBeenCalled()
  })
  it('lets a focused button take its own Enter (no double press)', () => {
    const r = setup()
    const a = vi.fn()
    r.register({ enter: a, any: a })
    expect(r.handle(press('Enter', 'Enter', el('BUTTON', ['button'])))).toBe(false)
    expect(a).not.toHaveBeenCalled()
  })
  it('copes with a key sent to the window or document (no element focused)', () => {
    const r = setup()
    const a = vi.fn()
    r.register({ enter: a })
    expect(r.handle(press('Enter', 'Enter', {}))).toBe(true)
    expect(r.handle(press('Enter', 'Enter', null))).toBe(true)
    expect(a).toHaveBeenCalledTimes(2)
  })
  it('passes the number to choice handlers', () => {
    const r = setup()
    const choice = vi.fn()
    r.register({ choice })
    r.handle(press('Digit3', '3'))
    expect(choice).toHaveBeenCalledWith(3)
  })
})

describe('playInTurn', () => {
  const deps = (cancelAfter = Infinity) => {
    const played: string[] = []
    let finishedCount = 0
    return {
      played,
      deps: {
        play: async (s: { id: string }) => void played.push(s.id),
        finished: async () => void (finishedCount += 1),
        wait: async () => {},
        cancelled: () => played.length >= cancelAfter,
      },
      finishedCount: () => finishedCount,
    }
  }
  it('plays each sound once the last has finished', async () => {
    const d = deps()
    expect(await playInTurn([{ id: 'sara_aa' }, { id: 'w1', text: 'กา' }, { id: 'w2' }], d.deps)).toBe(true)
    expect(d.played).toEqual(['sara_aa', 'w1', 'w2'])
    expect(d.finishedCount()).toBe(3)
  })
  it('stops when another sound or Stop takes over', async () => {
    const d = deps(2)
    expect(await playInTurn([{ id: 'a' }, { id: 'b' }, { id: 'c' }], d.deps)).toBe(false)
    expect(d.played).toEqual(['a', 'b'])
  })
  it('waits between sounds', async () => {
    const wait = vi.fn(async () => {})
    await playInTurn([{ id: 'a' }, { id: 'b' }], { play: async () => 'voice', finished: async () => {}, wait, cancelled: () => false }, 250)
    expect(wait).toHaveBeenCalledExactlyOnceWith(250)
  })
  it('doesn\'t pause after a sound that couldn\'t play', async () => {
    const wait = vi.fn(async () => {})
    await playInTurn([{ id: 'a' }, { id: 'b' }, { id: 'c' }], { play: async () => 'none', finished: async () => {}, wait, cancelled: () => false }, 250)
    expect(wait).not.toHaveBeenCalled()
  })
})

describe('the shortcuts setting', () => {
  it('travels in the progress file, and only as true or false', () => {
    expect(validatePersonalSettings({ keyboardShortcuts: false })).toEqual({ keyboardShortcuts: false })
    expect(validatePersonalSettings({ keyboardShortcuts: 'no' })).toEqual({})
  })
})
