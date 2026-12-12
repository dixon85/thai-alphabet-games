/** Thai combining marks: above/below vowels (ั ิ ี ึ ื ุ ู ฺ), and ็ ่ ้ ๊ ๋ ์ ํ ๎. They never stand alone. */
const COMBINING = /[ัิ-ฺ็-๎]/u

export function isCombining(char: string): boolean {
  return COMBINING.test(char)
}

/** Thai consonants ก–ฮ. */
export function isConsonant(char: string): boolean {
  return char >= 'ก' && char <= 'ฮ'
}

/** Show a combining mark on a dotted circle so it can be seen on its own (e.g. a key cap). */
export function displayChar(char: string): string {
  return isCombining(char) ? `◌${char}` : char
}

export interface Cluster {
  /** The visible cluster, e.g. 'น้ำ' → 'น้' then 'ำ'. */
  text: string
  /** Start index (code units) in the source string. */
  start: number
  /** End index (exclusive). */
  end: number
}

/**
 * Split text into clusters that render as one unit. Typing targets are drawn per cluster,
 * while typing progress is tracked per code point (a cluster can take several keystrokes).
 */
export function clusters(text: string): Cluster[] {
  const segmenter = typeof Intl !== 'undefined' && 'Segmenter' in Intl
    ? new Intl.Segmenter('th', { granularity: 'grapheme' })
    : null

  if (segmenter) {
    return [...segmenter.segment(text)].map(s => ({ text: s.segment, start: s.index, end: s.index + s.segment.length }))
  }
  return fallbackClusters(text)
}

/** Combining-mark rule used where Intl.Segmenter is missing. Exported for tests. */
export function fallbackClusters(text: string): Cluster[] {
  const out: Cluster[] = []
  for (let i = 0; i < text.length; i++) {
    const ch = text[i]!
    const last = out[out.length - 1]
    if (isCombining(ch) && last && last.text !== ' ') {
      last.text += ch
      last.end = i + 1
    }
    else {
      out.push({ text: ch, start: i, end: i + 1 })
    }
  }
  return out
}

export type TypedClusterStatus = 'done' | 'current' | 'todo'

export interface TypedCluster extends Cluster {
  status: TypedClusterStatus
  /** Part-way through a combined character (ก then ่): the typed part, so each keystroke shows at once. */
  typed: string
  rest: string
}

/** The text to type as characters as they're drawn (combined characters kept whole), and how far each is typed. */
export function typedClusters(text: string, pos: number): TypedCluster[] {
  return clusters(text).map((c) => {
    const status: TypedClusterStatus = c.end <= pos ? 'done' : c.start <= pos ? 'current' : 'todo'
    const typed = status === 'current' ? c.text.slice(0, pos - c.start) : ''
    return { ...c, status, typed, rest: c.text.slice(typed.length) }
  })
}

/**
 * Whether this browser keeps a consonant and its mark joined when they're in two spans (to colour the typed
 * part apart). Chrome and Firefox do; some browsers (older Safari) split them and draw the mark on a ◌. Measured:
 * if the split version is wider than the whole, it doesn't.
 */
let splitMeasured: boolean | undefined
export function canSplitClusters(doc: Document = document): boolean {
  // Measured once: it lays the probe out, and the browser's answer doesn't change.
  if (splitMeasured !== undefined) return splitMeasured
  const probe = doc.createElement('span')
  probe.lang = 'th'
  probe.style.cssText = 'position:absolute;visibility:hidden;white-space:nowrap;font-size:40px'
  probe.className = 'thai'
  probe.innerHTML = '<span>ก่</span>'
  doc.body.appendChild(probe)
  const whole = probe.getBoundingClientRect().width
  probe.innerHTML = '<span>ก</span><span style="color:red">่</span>'
  const split = probe.getBoundingClientRect().width
  probe.remove()
  // A browser that hasn't laid out the probe (no fonts yet, a test DOM) gives 0: ask again next time.
  if (whole === 0) return false
  splitMeasured = split <= whole + 1
  return splitMeasured
}
