/**
 * Keyboard shortcuts (Stage 6.3): one set of keys for every lesson and game.
 *
 *   Enter   the main action on screen (Continue, Next, Start, Check)
 *   1–9     an answer in a choice question (1–4 in quizzes, 1–3 in Class Sort)
 *   R       play: the question's sound, or every sound on a card in turn
 *   ← →     previous / next where you browse (slides, the explorers)
 *   ?       the list of shortcuts
 *
 * Keys are matched by where they are on the keyboard (`code`), not by the character they type (`key`), so they
 * still work with the Thai layout switched on: there the R key types พ and the 1 key types ๅ.
 */
export type Shortcut
  = | { kind: 'enter' }
    | { kind: 'play' }
    | { kind: 'previous' }
    | { kind: 'next' }
    | { kind: 'help' }
    | { kind: 'choice', n: number }

export type ShortcutKind = Shortcut['kind']

type KeyLike = Pick<KeyboardEvent, 'code' | 'key' | 'shiftKey' | 'ctrlKey' | 'metaKey' | 'altKey'>

/** The shortcut a key press means, if any. Ctrl, Alt and ⌘ combinations are the browser's and system's own. */
export function shortcutOf(e: KeyLike): Shortcut | null {
  if (e.ctrlKey || e.metaKey || e.altKey) return null
  // "?" is Shift + / on English layouts but elsewhere on others (Shift + ß in German), so its character counts.
  if (e.key === '?' || (e.code === 'Slash' && e.shiftKey)) return { kind: 'help' }
  if (e.shiftKey) return null
  if (e.code === 'Enter' || e.code === 'NumpadEnter') return { kind: 'enter' }
  if (e.code === 'KeyR') return { kind: 'play' }
  if (e.code === 'ArrowLeft') return { kind: 'previous' }
  if (e.code === 'ArrowRight') return { kind: 'next' }
  const digit = /^(?:Digit|Numpad)([1-9])$/.exec(e.code)
  if (digit) return { kind: 'choice', n: Number(digit[1]) }
  return null
}

/** Keys that never count as "any key" (Next after an answer): modifiers, Tab, Escape, function keys. */
const NOT_ANY = /^(?:Shift|Control|Alt|AltGraph|Meta|OS|CapsLock|Tab|Escape|ContextMenu|Fn|F\d+)$/

/**
 * Whether a key press can count as "any key" (Next after an answer, the start of a round). R and ? keep their
 * own meaning, so R can replay the sound while Next waits.
 */
export function isAnyKey(e: KeyLike): boolean {
  if (e.ctrlKey || e.metaKey || e.altKey || NOT_ANY.test(e.key)) return false
  const s = shortcutOf(e)
  return s?.kind !== 'play' && s?.kind !== 'help'
}

interface TargetLike {
  tagName: string
  isContentEditable?: boolean
  closest: (selector: string) => unknown
}

/** A text field (or anything typed into): every key belongs to it. */
export function isTextField(target: TargetLike | null): boolean {
  if (!target) return false
  return ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName) || !!target.isContentEditable
}

/**
 * Whether the focused element handles this key itself, as browsers and screen readers expect: Enter (and Space)
 * on a button or link is its own click; arrows move within radio buttons, sliders, tabs and lists.
 */
export function focusOwnsKey(target: TargetLike | null, kind: ShortcutKind | 'any', key = ''): boolean {
  if (!target) return false
  if (isTextField(target)) return true
  const control = target.closest('button, a[href], summary, [role="button"], [role="link"]')
  if (control && (kind === 'enter' || key === 'Enter' || key === ' ')) return true
  if ((kind === 'previous' || kind === 'next') && target.closest('[role="radiogroup"], [role="slider"], [role="tablist"], [role="listbox"], [role="menu"]')) return true
  return false
}

// --- The registry ------------------------------------------------------------------------------------------

/** What a screen does with each shortcut. Return false when it isn't for you now, to let the next screen try. */
export interface ShortcutHandlers {
  enter?: () => unknown
  play?: () => unknown
  previous?: () => unknown
  next?: () => unknown
  help?: () => unknown
  choice?: (n: number) => unknown
  /** Any other key (not R or ?): Next after an answer, the start of a round. */
  any?: () => unknown
}

interface Registration { handlers: ShortcutHandlers, enabled: () => boolean }

type EventLike = KeyLike & {
  repeat: boolean
  defaultPrevented: boolean
  target: EventTarget | null
  preventDefault: () => void
}

/**
 * Every screen's shortcuts in one place, with one window listener: the newest screen (a Next button over its
 * game, a game over its lesson) gets the first say. Before Stage 6.3 each component listened for itself, with
 * its own rules, so Enter worked on some screens and not others.
 */
export function createShortcutRegistry(opts: { isOn: () => boolean, typing: () => boolean }) {
  const stack: Registration[] = []

  function register(handlers: ShortcutHandlers, enabled: () => boolean = () => true): () => void {
    const entry = { handlers, enabled }
    stack.push(entry)
    return () => {
      const i = stack.indexOf(entry)
      if (i >= 0) stack.splice(i, 1)
    }
  }

  /** Handles a key press if a screen wants it; true when it did (the key's default action is then stopped). */
  function handle(e: EventLike): boolean {
    if (e.defaultPrevented || e.repeat || !opts.isOn() || opts.typing()) return false
    // Keys reach the page from an element (the focused one, or <body>); anything else counts as no focus.
    const target = typeof (e.target as Partial<TargetLike> | null)?.closest === 'function' ? e.target as unknown as TargetLike : null
    const live = stack.filter(r => r.enabled()).reverse()
    const s = shortcutOf(e)
    if (s && !focusOwnsKey(target, s.kind, e.key)) {
      for (const r of live) {
        const { choice, ...plain } = r.handlers
        const run = s.kind === 'choice' ? (choice && (() => choice(s.n))) : plain[s.kind]
        if (run && run() !== false) {
          e.preventDefault()
          return true
        }
      }
    }
    if (isAnyKey(e) && !focusOwnsKey(target, 'any', e.key)) {
      for (const r of live) {
        if (r.handlers.any && r.handlers.any() !== false) {
          e.preventDefault()
          return true
        }
      }
    }
    return false
  }

  return { register, handle, size: () => stack.length }
}
