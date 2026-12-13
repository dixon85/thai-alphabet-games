import recorded from './recorded.json'

// The whole clip list, hashes included, for `pnpm voices` and the clip review page only (Stage 6.4). It has a
// module of its own so the hashes stay out of the code every page loads: the app learns which items have a clip
// from content/recordedItems.ts, which carries only the ids.

/**
 * The clips in public/audio, as written by `pnpm voices generate` (scripts/voices): the voice that made them
 * and, per item id, a hash of that voice and the text it read, so changed text is regenerated and the review
 * page shows a regenerated clip as unchecked. A native speaker's recordings will later replace the files.
 */
export interface RecordedClips {
  /** Google Cloud voice name, e.g. 'th-TH-Chirp3-HD-Kore'; null before any clip is generated. */
  voice: string | null
  clips: Record<string, string>
  /**
   * Every clip starts with the voice (leading silence trimmed, Stage 5.3.5): the trim method's version, set by
   * `pnpm voices trim` and kept by `generate`, which trims what it makes. Missing: some clips aren't trimmed.
   */
  trimmed?: number
}
export const recordedClips: RecordedClips = recorded
