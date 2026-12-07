/**
 * The letters printed on the learner's own keyboard, so "press D" matches what they see. Thai typing maps
 * keys by position (KeyboardEvent.code), so the Thai side is the same on every keyboard; only these Latin
 * names change. US and UK keyboards print the same letters on these keys.
 */
export const KEYBOARD_LAYOUTS = ['auto', 'us', 'de', 'fr'] as const
export type KeyboardLayout = (typeof KEYBOARD_LAYOUTS)[number]
export type FixedLayout = Exclude<KeyboardLayout, 'auto'>

/** Differences from the US labels in KEDMANEE_ROWS, by key code. */
const OVERRIDES: Record<FixedLayout, Readonly<Record<string, string>>> = {
  us: {},
  // German QWERTZ: Z and Y swap; umlauts and ß sit on the punctuation keys.
  de: {
    Backquote: '^', Minus: 'ß', Equal: '´', KeyY: 'Z', KeyZ: 'Y', BracketLeft: 'Ü', BracketRight: '+',
    Backslash: '#', Semicolon: 'Ö', Quote: 'Ä', Slash: '-',
  },
  // French AZERTY: A/Q and Z/W swap, M moves to the home row. Digit keys keep their printed numbers.
  fr: {
    Backquote: '²', Minus: ')', Equal: '=', KeyQ: 'A', KeyW: 'Z', BracketLeft: '^', BracketRight: '$',
    Backslash: '*', KeyA: 'Q', Semicolon: 'M', Quote: 'Ù', KeyZ: 'W', KeyM: ',', Comma: ';', Period: ':',
    Slash: '!',
  },
}

/** A key's printed name on a fixed layout, falling back to the US label. */
export function layoutLabel(layout: FixedLayout, code: string, usLabel: string): string {
  return OVERRIDES[layout][code] ?? usLabel
}

/**
 * A key name from the browser's Keyboard Map API (Chromium on computers only): lower-case letters become
 * capitals, as printed on the keys. Digits stay digits, even where the key types a symbol first (AZERTY).
 */
export function mapLabel(code: string, value: string | undefined, usLabel: string): string {
  if (!value || /^Digit\d$/.test(code)) return usLabel
  return value.toLocaleUpperCase()
}
