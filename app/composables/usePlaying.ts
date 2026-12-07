/**
 * True while a game board is on screen. The layout hides the site header and breadcrumbs, and the game page
 * hides its introduction, so the whole game fits on one screen.
 */
export function usePlaying() {
  return useState<boolean>('game-playing', () => false)
}
