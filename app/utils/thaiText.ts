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
