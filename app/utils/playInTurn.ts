/**
 * The longest a single sound is waited for (Stage 6.4.3): a clip whose end never arrives (a stalled speaker or
 * browser) is treated as finished after this, so nothing that waits for a sound can wait for ever. The tests use
 * it too, as the most a sound can take.
 */
export const SOUND_BACKSTOP_MS = 8000

/** One sound in a "play in turn" run: a recorded item, or text for the device voice to read. */
export interface InTurnSound { id: string, text?: string }

export interface InTurnDeps {
  /** Resolves to 'none' when the sound couldn't play. */
  play: (sound: InTurnSound) => Promise<unknown>
  /** Resolves when the sound just started has finished. */
  finished: () => Promise<void>
  wait: (ms: number) => Promise<void>
  /** True once another sound, or Stop, has taken over. */
  cancelled: () => boolean
}

/** A short pause between sounds, so each is heard on its own. */
export const IN_TURN_GAP_MS = 400

/**
 * Plays sounds one after another, each once the last has finished, until done or cancelled (Stage 6.3: a
 * vowel card's Play all, or R). Resolves true if every sound played.
 */
export async function playInTurn(sounds: readonly InTurnSound[], deps: InTurnDeps, gapMs = IN_TURN_GAP_MS): Promise<boolean> {
  let sounded = false
  for (const sound of sounds) {
    // The pause is only between sounds heard: after one that couldn't play (no voice, no recording) there is
    // nothing to separate (Stage 6.4.4).
    if (sounded) await deps.wait(gapMs)
    if (deps.cancelled()) return false
    sounded = (await deps.play(sound)) !== 'none'
    if (deps.cancelled()) return false
    await deps.finished()
  }
  return !deps.cancelled()
}
