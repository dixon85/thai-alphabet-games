import type { InjectionKey } from 'vue'

/** A freestyle game opens on its ready card, then shows the board. Lessons start on the board. */
export type GamePhase = 'ready' | 'playing'

/** Lets the result screen inside a game reopen the options on the ready card. */
export const gameFrameKey: InjectionKey<{ changeOptions: () => void, hasOptions: () => boolean, toBoard: () => void }> = Symbol('gameFrame')

/** Respect the visitor's motion setting (Settings → Motion, or the system preference) when scrolling. */
export function scrollBehavior(): ScrollBehavior {
  const setting = document.documentElement.dataset.motion
  if (setting === 'reduce') return 'auto'
  if (setting === 'full') return 'smooth'
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth'
}
