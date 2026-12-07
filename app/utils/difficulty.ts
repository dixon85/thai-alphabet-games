/** Freestyle difficulty levels. Lessons pass their own exact settings instead. */
export const LEVELS = ['easy', 'medium', 'hard', 'expert'] as const
export type Level = (typeof LEVELS)[number]

/** Hardest first: used to show the best score at the hardest level played. */
export const LEVELS_HARDEST_FIRST: readonly Level[] = [...LEVELS].reverse()
