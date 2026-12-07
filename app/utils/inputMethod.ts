/**
 * How a round was typed: a physical keyboard ("keys"), or taps on the on-screen keyboard or the phone's own
 * keyboard ("screen"). Typing games keep separate bests for each, since tapping is much slower than typing.
 */
export const INPUT_METHODS = ['keys', 'screen'] as const
export type InputMethod = (typeof INPUT_METHODS)[number]

/** The method used for most of a round's key presses (a tie counts as keys). */
export function majorityInput(counts: Readonly<Record<InputMethod, number>>, fallback: InputMethod): InputMethod {
  if (counts.keys === 0 && counts.screen === 0) return fallback
  return counts.screen > counts.keys ? 'screen' : 'keys'
}
