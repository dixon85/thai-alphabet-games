// The site's only Worker code (Stage 6.5). wrangler.jsonc runs it for /api/* addresses alone; every other request
// is served straight from the static assets, free, as before. The work is in shared/utils/feedback.ts.
import { handleFeedbackRequest, type FeedbackStore } from '../shared/utils/feedback'

interface Env {
  /** Workers KV namespace for tester reports (wrangler.jsonc). */
  FEEDBACK?: FeedbackStore
}

export default {
  fetch(request: Request, env: Env): Promise<Response> {
    return handleFeedbackRequest(request, env.FEEDBACK)
  },
}
