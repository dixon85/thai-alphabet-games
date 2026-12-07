/** Which finger presses each key in standard touch typing. Hand first, then finger, from the outside in. */
export type Hand = 'left' | 'right'
export type FingerName = 'pinky' | 'ring' | 'middle' | 'index' | 'thumb'
export interface Finger { hand: Hand, finger: FingerName }

const COLUMNS: [readonly string[], Finger][] = [
  [['Backquote', 'Digit1', 'KeyQ', 'KeyA', 'KeyZ'], { hand: 'left', finger: 'pinky' }],
  [['Digit2', 'KeyW', 'KeyS', 'KeyX'], { hand: 'left', finger: 'ring' }],
  [['Digit3', 'KeyE', 'KeyD', 'KeyC'], { hand: 'left', finger: 'middle' }],
  [['Digit4', 'Digit5', 'KeyR', 'KeyT', 'KeyF', 'KeyG', 'KeyV', 'KeyB'], { hand: 'left', finger: 'index' }],
  [['Digit6', 'Digit7', 'KeyY', 'KeyU', 'KeyH', 'KeyJ', 'KeyN', 'KeyM'], { hand: 'right', finger: 'index' }],
  [['Digit8', 'KeyI', 'KeyK', 'Comma'], { hand: 'right', finger: 'middle' }],
  [['Digit9', 'KeyO', 'KeyL', 'Period'], { hand: 'right', finger: 'ring' }],
  [['Digit0', 'Minus', 'Equal', 'KeyP', 'BracketLeft', 'BracketRight', 'Backslash', 'Semicolon', 'Quote', 'Slash'], { hand: 'right', finger: 'pinky' }],
]

const byCode = new Map<string, Finger>()
for (const [codes, finger] of COLUMNS) for (const code of codes) byCode.set(code, finger)
byCode.set('Space', { hand: 'right', finger: 'thumb' })
// The edge keys drawn on wide keyboards: little fingers.
for (const code of ['Tab', 'CapsLock', 'ShiftLeft']) byCode.set(code, { hand: 'left', finger: 'pinky' })
for (const code of ['Backspace', 'Enter', 'ShiftRight']) byCode.set(code, { hand: 'right', finger: 'pinky' })

/** The Shift key to use with a key: the one under the other hand's little finger. */
export function shiftFor(code: string): 'ShiftLeft' | 'ShiftRight' | undefined {
  const f = byCode.get(code)
  if (!f) return undefined
  return f.hand === 'left' ? 'ShiftRight' : 'ShiftLeft'
}

export function fingerFor(code: string): Finger | undefined {
  return byCode.get(code)
}

/** The fingers for one character: its key, plus the other hand's little finger on Shift. */
export function fingersFor(code: string, shift: boolean): Finger[] {
  const main = fingerFor(code)
  if (!main) return []
  if (!shift) return [main]
  return [main, { hand: main.hand === 'left' ? 'right' : 'left', finger: 'pinky' }]
}

/** "pinky", "ring"… as a CSS-friendly key, used to colour keys by finger. */
export function fingerClass(code: string): string | undefined {
  const f = fingerFor(code)
  return f && f.finger !== 'thumb' ? `finger--${f.finger}` : undefined
}
