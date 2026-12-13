// Every clip the app can play, with what the review page shows for it (Stage 5.3.3). Used by the voice-clip
// script (scripts/voices), the clip review page and the tests; the app itself plays clips by id.
import { recordableItems, spokenItemInfo, spokenText } from './audio'
import { chantRoman, chants, chantText } from './chants'
import { letterByChar } from './letters'
import { phraseId, phraseRespellings } from './phrases'
import { introPhrases } from './intro'
import { readNowWords } from './readNow'
import { slideExamples, slideQuestions } from './slides'
import { syllables } from './syllables'
import { vowels } from './vowels'
import { words } from './words'

export type ClipKind = 'letter' | 'sound' | 'vowel' | 'key' | 'word' | 'syllable' | 'chant'

export interface ClipInfo {
  id: string
  kind: ClipKind
  /** As shown: the letter, the vowel on อ, the mark on ◌, or the word. */
  written: string
  /** Romanised (or, for a key, English) name. */
  name: string
  /** What the AI voice is sent (respelled where needed). */
  text: string
}


/**
 * The phrases: every word, syllable, example and chant the app says, once per distinct text. A single letter
 * is left out: it plays its letter-name clip instead.
 */
export function phraseClips(): ClipInfo[] {
  const sources: { kind: ClipKind, thai: string, roman: string }[] = [
    ...words.map(w => ({ kind: 'word' as const, thai: w.thai, roman: w.roman })),
    ...vowels.flatMap(v => (v.examples ?? []).map(e => ({ kind: 'word' as const, thai: e.thai, roman: e.roman }))),
    ...Object.values(slideExamples).flat(2).map(e => ({ kind: 'word' as const, thai: e.thai, roman: e.roman })),
    // "Work one out" words (a question with no romanisation isn't a word, so has nothing to say).
    ...Object.values(slideQuestions).flatMap(Object.values).flat().filter(q => q.roman).map(q => ({ kind: 'word' as const, thai: q.thai, roman: q.roman })),
    ...introPhrases.map(p => ({ kind: 'word' as const, thai: p.thai, roman: p.roman })),
    ...Object.values(readNowWords).flat().map(w => ({ kind: 'word' as const, thai: w.thai, roman: w.roman })),
    ...syllables.map(s => ({ kind: 'syllable' as const, thai: s.thai, roman: s.roman })),
    ...(['mid', 'high', 'low'] as const).filter(cls => chants[cls]?.length).map(cls => ({ kind: 'chant' as const, thai: chantText(cls), roman: chantRoman(cls) })),
  ]
  const byId = new Map<string, ClipInfo>()
  for (const s of sources) {
    if (letterByChar.has(s.thai)) continue
    const id = phraseId(s.thai)
    if (!byId.has(id)) byId.set(id, { id, kind: s.kind, written: s.thai, name: s.roman, text: phraseRespellings[s.thai] ?? s.thai })
  }
  return [...byId.values()]
}

/** Letter, sound, vowel and key names, then the phrases. */
export function allClips(): ClipInfo[] {
  const names = recordableItems().flatMap((id) => {
    const info = spokenItemInfo(id)
    return info ? [{ ...info, text: spokenText(id, 'recording') ?? info.text }] : []
  })
  return [...names, ...phraseClips()]
}
