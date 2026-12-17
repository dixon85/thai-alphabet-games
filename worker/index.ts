// The site's only Worker code (Stage 6.5). wrangler.jsonc runs it for /api/* addresses alone; every other request
// is served straight from the static assets, free, as before. The work is in shared/utils.
import { handleFeedbackRequest, json, type FeedbackStore } from '../shared/utils/feedback'
import { handleReviewRequest } from '../shared/utils/reviewReport'

interface Env {
  /** Workers KV namespace for reports of every kind, each under its own label (wrangler.jsonc). */
  FEEDBACK?: FeedbackStore
}

export default {
  fetch(request: Request, env: Env): Promise<Response> {
    const { pathname } = new URL(request.url)
    if (pathname === '/api/feedback') return handleFeedbackRequest(request, env.FEEDBACK)
    if (pathname === '/api/review') return handleReviewRequest(request, env.FEEDBACK)
    return Promise.resolve(json(404, { error: 'not-found' }))
  },
}
