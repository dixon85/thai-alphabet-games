// Words and phrases the app speaks besides the names in content/audio.ts (Stage 5.3.3): typing words, Tone
// Calculator syllables, vowel example words, class chants and lesson-slide examples. The same Thai text can
// appear in several places (ไก่ is a vowel example and a slide example), so a clip belongs to the text: its id is
// made from the text, and one recording serves every place that says it. Anything the app says can be played
// by its id; texts that have no clip (the learner's own sentences) fall back to the device voice.

/** 'phrase-' and an 8-hex-digit FNV-1a hash of the text: stable, short, and safe as a file name. */
export function phraseId(text: string): string {
  let hash = 0x811C9DC5
  for (const ch of text.normalize('NFC')) {
    hash ^= ch.codePointAt(0)!
    hash = Math.imul(hash, 0x01000193) >>> 0
  }
  return `phrase-${hash.toString(16).padStart(8, '0')}`
}

/**
 * Respellings for phrases the AI voice misreads, keyed by the text as the app shows it (the clip review notes
 * give it): the text to send to the voice instead. Device voices keep the normal text. Each needs a comment
 * saying what the voice did wrong.
 */
export const phraseRespellings: Readonly<Record<string, string>> = {}
