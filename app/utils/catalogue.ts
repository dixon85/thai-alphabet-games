import type { GameId } from '#shared/types/progress'

/** Everything learners can play or browse on its own. `path: null` = not built yet (shown as coming soon). */
export interface CatalogueEntry {
  /** i18n key under `games.` */
  key: string
  path: string | null
  /** Thai shown on the card. */
  glyph: string
  /** The game id, for best scores (explorers have none). */
  game?: GameId
}

export const games = (): CatalogueEntry[] => catalogue.filter(e => e.game)

export const catalogue: readonly CatalogueEntry[] = [
  { key: 'letterExplorer', path: '/explore/letters', glyph: 'ก' },
  { key: 'vowelExplorer', path: '/explore/vowels', glyph: 'อา' },
  { key: 'soundQuiz', path: '/games/sound-quiz', game: 'sound-quiz', glyph: 'ไก่' },
  { key: 'listeningQuiz', path: '/games/listening-quiz', game: 'listening-quiz', glyph: 'ขอ' },
  { key: 'classSort', path: '/games/class-sort', game: 'class-sort', glyph: 'กลาง' },
  { key: 'toneCalculator', path: '/games/tone-calculator', game: 'tone-calculator', glyph: 'พ่อ' },
  { key: 'vowelMatch', path: '/games/vowel-match', game: 'vowel-match', glyph: 'กา' },
  { key: 'memory', path: '/games/memory', game: 'memory', glyph: 'ป' },
  { key: 'typingDojo', path: '/games/typing-dojo', game: 'typing-dojo', glyph: 'ฟหกด' },
  { key: 'letterRain', path: '/games/letter-rain', game: 'letter-rain', glyph: 'ส ว' },
]
