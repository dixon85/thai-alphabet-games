// Tester feedback (Stage 6.5): the Report a problem button and its form, on trial builds only (workers.dev,
// previews, local work), never on a build for the real domain.
// The details a report carries are gathered in app/utils/feedbackContext.ts, loaded with the form only.

/** Where the form was opened from: a game or lesson bar names its step ("Set 1 · ข 3/7"). */
export interface FeedbackOpener {
  where?: string
}

/** The form is open (null: closed). One for the app; the layout shows the form. */
export function useFeedbackOpen() {
  return useState<FeedbackOpener | null>('feedback-open', () => null)
}

/** Reports can be sent: a trial build. */
export function useFeedbackOn() {
  return !useRuntimeConfig().public.indexable
}

/**
 * How many game or lesson bars are showing. Each carries its own report button, so the floating one steps aside
 * rather than cover the answers, Continue or the keyboard.
 */
export function useFeedbackBars() {
  return useState('feedback-bars', () => 0)
}
