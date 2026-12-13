import ids from 'virtual:recorded-ids'

/**
 * Item ids with a clip at /audio/<id>.mp3 (content/recorded.json); items without one use the device's Thai voice.
 * Only the ids reach the app (modules/recorded-ids): the hashes stay with `pnpm voices` and the review page.
 */
export const recordedItems: ReadonlySet<string> = new Set(ids)
