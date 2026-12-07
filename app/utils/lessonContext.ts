import type { InjectionKey, Ref } from 'vue'

/**
 * Given by a lesson or set practice to the games inside it: the game bar shows where the learner is in the
 * lesson ("Step 3 of 7") and its × leaves the lesson (saved, to resume) instead of quitting the game.
 */
export interface LessonContext {
  /** Where the learner is ("Set 1 · ข"), shown at the left of the bar. */
  step: Readonly<Ref<string>>
  /** How far through ("3/7"), with its spoken form ("Step 3 of 7"). */
  progress: Readonly<Ref<{ short: string, long: string }>>
  leaveLabel: Readonly<Ref<string>>
  leave: () => void
  /** The button a finished game shows in its results, in place of Play again ("Continue", "See results"). */
  continueLabel: Readonly<Ref<string>>
  next: () => void
}

export const lessonContextKey: InjectionKey<LessonContext> = Symbol('lesson')
