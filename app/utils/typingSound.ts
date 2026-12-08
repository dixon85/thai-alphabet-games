// What Typing Dojo says for each key (Stage 5.3.2). A consonant can be said two ways:
// - its full name, กอ ไก่ (gɔɔ gài): the picture word tells letters that sound alike apart (ข ค ฆ);
// - its sound only, กอ (gɔɔ): short enough to keep up with fast typing. The letter is on screen, so the
//   picture word isn't needed to know which one it is.
// Vowels, marks and digits have one spoken form each.
import { letterById } from '#content/letters'

export type SoundMode = 'auto' | 'name' | 'sound' | 'off'
export const SOUND_MODES: readonly SoundMode[] = ['auto', 'name', 'sound', 'off']

/** About how long a full name takes to say. Auto says the sound only when keys come faster than this. */
export const NAME_MS = 1000

/** The sound-only item for a consonant ('sound-ko_kai'); anything else has no shorter form. */
export function soundItem(item: string): string {
  return letterById.has(item) ? `sound-${item}` : item
}

/**
 * The item to play for a key, or null for silence.
 * - auto: the full name, unless the learner is typing faster than it can be said (`msSinceLastKey` under
 *   NAME_MS), then the sound only. `alwaysName` keeps the full name for a lesson's own letters.
 * - name / sound: always that; off: nothing.
 */
export function keySound(item: string, mode: SoundMode, msSinceLastKey: number | null, alwaysName = false): string | null {
  if (mode === 'off') return null
  if (mode === 'name' || alwaysName) return item
  if (mode === 'sound') return soundItem(item)
  return msSinceLastKey !== null && msSinceLastKey < NAME_MS ? soundItem(item) : item
}
