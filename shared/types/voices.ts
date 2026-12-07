// The voice audition's manifest (Stage 5.2): written by `pnpm voices audition` to public/voice-review/audition.json
// and read by the clip review page.

export interface AuditionManifest {
  /** Short voice names, e.g. 'Kore'; each voice's clips are in public/voice-review/<voice>/<id>.mp3. */
  voices: string[]
  /** The names tried, with the text each voice read. */
  items: { id: string, text: string }[]
}
