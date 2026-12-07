import type { KeyPosition } from '#shared/types/content'

/** One key of the Kedmanee layout: [KeyboardEvent.code, unshifted char, shifted char, Latin label]. */
export type KedmaneeKey = readonly [code: string, normal: string, shifted: string, label: string]

/** The Thai Kedmanee layout (TIS 820-2538), row by row. */
export const KEDMANEE_ROWS: readonly (readonly KedmaneeKey[])[] = [
  [
    ['Backquote', '_', '%', '`'], ['Digit1', 'ๅ', '+', '1'], ['Digit2', '/', '๑', '2'], ['Digit3', '-', '๒', '3'],
    ['Digit4', 'ภ', '๓', '4'], ['Digit5', 'ถ', '๔', '5'], ['Digit6', 'ุ', 'ู', '6'], ['Digit7', 'ึ', '฿', '7'],
    ['Digit8', 'ค', '๕', '8'], ['Digit9', 'ต', '๖', '9'], ['Digit0', 'จ', '๗', '0'], ['Minus', 'ข', '๘', '-'],
    ['Equal', 'ช', '๙', '='],
  ],
  [
    ['KeyQ', 'ๆ', '๐', 'Q'], ['KeyW', 'ไ', '"', 'W'], ['KeyE', 'ำ', 'ฎ', 'E'], ['KeyR', 'พ', 'ฑ', 'R'],
    ['KeyT', 'ะ', 'ธ', 'T'], ['KeyY', 'ั', 'ํ', 'Y'], ['KeyU', 'ี', '๊', 'U'], ['KeyI', 'ร', 'ณ', 'I'],
    ['KeyO', 'น', 'ฯ', 'O'], ['KeyP', 'ย', 'ญ', 'P'], ['BracketLeft', 'บ', 'ฐ', '['], ['BracketRight', 'ล', ',', ']'],
    ['Backslash', 'ฃ', 'ฅ', '\\'],
  ],
  [
    ['KeyA', 'ฟ', 'ฤ', 'A'], ['KeyS', 'ห', 'ฆ', 'S'], ['KeyD', 'ก', 'ฏ', 'D'], ['KeyF', 'ด', 'โ', 'F'],
    ['KeyG', 'เ', 'ฌ', 'G'], ['KeyH', '้', '็', 'H'], ['KeyJ', '่', '๋', 'J'], ['KeyK', 'า', 'ษ', 'K'],
    ['KeyL', 'ส', 'ศ', 'L'], ['Semicolon', 'ว', 'ซ', ';'], ['Quote', 'ง', '.', '\''],
  ],
  [
    ['KeyZ', 'ผ', '(', 'Z'], ['KeyX', 'ป', ')', 'X'], ['KeyC', 'แ', 'ฉ', 'C'], ['KeyV', 'อ', 'ฮ', 'V'],
    ['KeyB', 'ิ', 'ฺ', 'B'], ['KeyN', 'ื', '์', 'N'], ['KeyM', 'ท', '?', 'M'], ['Comma', 'ม', 'ฒ', ','],
    ['Period', 'ใ', 'ฬ', '.'], ['Slash', 'ฝ', 'ฦ', '/'],
  ],
]

const byCode = new Map<string, KedmaneeKey>()
const byChar = new Map<string, KeyPosition & { label: string }>()

for (const row of KEDMANEE_ROWS) {
  for (const key of row) {
    const [code, normal, shifted, label] = key
    byCode.set(code, key)
    byChar.set(normal, { code, shift: false, label })
    byChar.set(shifted, { code, shift: true, label })
  }
}
byChar.set(' ', { code: 'Space', shift: false, label: 'Space' })

/** Where a character sits on the Kedmanee layout, or `undefined` if it isn't on it. */
export function keyForChar(char: string): (KeyPosition & { label: string }) | undefined {
  return byChar.get(char)
}

/** The character a physical key produces on Kedmanee, or `undefined` for keys outside the layout. */
export function charForKey(code: string, shift: boolean): string | undefined {
  if (code === 'Space') return ' '
  const key = byCode.get(code)
  if (!key) return undefined
  return shift ? key[2] : key[1]
}

/** Human label for a character's key, e.g. "D" or "Shift + ;". */
export function keyLabel(char: string): string {
  const k = byChar.get(char)
  if (!k) return ''
  return k.shift ? `Shift + ${k.label}` : k.label
}

export interface KeyLike {
  key: string
  code: string
  shiftKey: boolean
  ctrlKey: boolean
  metaKey: boolean
  altKey: boolean
  isComposing?: boolean
  keyCode?: number
}

const THAI_RANGE = /^[฀-๿]$/u

/**
 * The Thai character for a key press. If the system Thai layout is active, `key` is already Thai and is used as is.
 * Otherwise the physical key is mapped through Kedmanee, so no system settings are needed.
 * Returns `null` for shortcuts, composition (IME) and keys outside the layout.
 */
export function thaiCharFromEvent(e: KeyLike): string | null {
  if (e.ctrlKey || e.metaKey || e.altKey) return null
  if (e.isComposing || e.keyCode === 229) return null
  if (e.key === ' ') return ' '
  if (THAI_RANGE.test(e.key)) return e.key
  return charForKey(e.code, e.shiftKey) ?? null
}
