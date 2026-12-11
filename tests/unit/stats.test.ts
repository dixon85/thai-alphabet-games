import { describe, expect, it } from 'vitest'
import { analyticsHosts, contentSecurityPolicy, headersFile } from '../../modules/static-host/headers'
import { dayRange, returnVisit } from '~/utils/stats'

const DAY = 24 * 60 * 60 * 1000

describe('usage statistics', () => {
  it('sends times as ranges, never exact', () => {
    expect([0, 1, 3, 7, 8, 14, 15, 30, 31, 90, 91, 400].map(dayRange))
      .toEqual(['0', '1', '2-7', '2-7', '8-14', '8-14', '15-30', '15-30', '31-90', '31-90', '91+', '91+'])
  })

  it('reports a return visit after a day or more, for a learner who has done a lesson', () => {
    const now = Date.UTC(2026, 11, 20)
    expect(returnVisit(now - 10 * DAY, now, now - 40 * DAY)).toEqual({ away: '8-14', since: '31-90' })
    expect(returnVisit(now - 3 * 60 * 60 * 1000, now, now - 40 * DAY)).toBeNull() // the same day
    expect(returnVisit(null, now, now - 40 * DAY)).toBeNull() // a first visit
    expect(returnVisit(now - 10 * DAY, now, null)).toBeNull() // no lesson yet
  })

  it('allows Umami\'s hosts in the Content-Security-Policy only when statistics are on', () => {
    expect(analyticsHosts('https://cloud.umami.is/script.js')).toEqual({ script: 'https://cloud.umami.is', connect: ['https://cloud.umami.is', 'https://gateway.umami.is'] })
    const off = contentSecurityPolicy([])
    const on = contentSecurityPolicy([], 'https://cloud.umami.is/script.js')
    expect(off).not.toContain('umami')
    expect(on).toContain(`script-src 'self' https://cloud.umami.is`)
    expect(on).toContain(`connect-src 'self' https://cloud.umami.is https://gateway.umami.is`)
    expect(headersFile({ scriptHashes: [], indexable: true })).not.toContain('umami')
  })
})
