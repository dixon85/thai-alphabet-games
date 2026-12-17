import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { allReports, problemMarkdown, reportBase, reviewedFrom, reviewMarkdown } from '../../scripts/reports'
import type { ReviewReport } from '../../shared/utils/reviewReport'

// Stage 6.5.4: pnpm reports.

const review = (at: string, marks: ReviewReport['marks'], partial = false): ReviewReport => ({
  id: `${at.slice(8, 10)}000000-aaaa`, receivedAt: at, kind: 'clips', reviewer: 'Nok', partial, marks, comment: '', favourite: null, total: 2, appVersion: '0.6.5',
})

describe('pnpm reports', () => {
  it('writes a problem report as a page to read, with its screenshot', () => {
    const md = problemMarkdown({ id: 'abcdef12-0000', receivedAt: '2026-12-14T10:00:00.000Z', type: 'bug', message: 'Letter Rain froze\nafter level 3', contact: null, context: { page: '/games/letter-rain' }, screenshot: 'shot:abcdef12-0000', screenshotType: 'image/png' }, 'a.png')
    expect(md).toContain('# bug: Letter Rain froze')
    expect(md).toContain('![screenshot](./a.png)')
    expect(md).toContain('- page: /games/letter-rain')
  })

  it('writes a review as a page: who, how far, and what was marked wrong', () => {
    const md = reviewMarkdown(review('2026-12-16T10:00:00.000Z', [{ key: 'clip:ko_kai:abc', verdict: 'ok', note: '' }, { key: 'clip:kho_khai:def', verdict: 'wrong', note: 'mid tone' }], true))
    expect(md).toContain('# Clip check from Nok (part-way)')
    expect(md).toContain('- Marked: 2 of 2 shown (1 OK, 1 wrong)')
    expect(md).toContain('- clip:kho_khai:def: mid tone')
    expect(reportBase(review('2026-12-16T10:00:00.000Z', []), 'clips')).toBe('2026-12-16T10-00-00-000Z-clips-16000000')
  })

  it('puts every kind in one list, newest first, and folds reviews into the record, newest verdict winning', () => {
    const dir = mkdtempSync(join(tmpdir(), 'reports-test-'))
    mkdirSync(join(dir, 'clips'))
    mkdirSync(join(dir, 'problems'))
    const older = review('2026-12-10T10:00:00.000Z', [{ key: 'clip:x:1', verdict: 'wrong', note: 'flat' }])
    const newer = review('2026-12-12T10:00:00.000Z', [{ key: 'clip:x:1', verdict: 'ok', note: '' }])
    writeFileSync(join(dir, 'clips', 'a.json'), JSON.stringify(older))
    writeFileSync(join(dir, 'clips', 'b.json'), JSON.stringify(newer))
    writeFileSync(join(dir, 'problems', 'c.json'), JSON.stringify({ kind: 'problem', id: 'p', receivedAt: '2026-12-11T00:00:00.000Z' }))
    const all = allReports(dir)
    expect(all.map(r => r.receivedAt)).toEqual(['2026-12-12T10:00:00.000Z', '2026-12-11T00:00:00.000Z', '2026-12-10T10:00:00.000Z'])
    expect(reviewedFrom(all, { marks: {} }).marks['clip:x:1']).toEqual({ verdict: 'ok', note: '', at: '2026-12-12T10:00:00.000Z' })
  })
})
