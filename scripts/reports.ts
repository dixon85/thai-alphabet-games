// pnpm reports (Stage 6.5.4; pnpm feedback in 6.5): downloads every report from Cloudflare (Workers KV) into
// reports/ (git-ignored), each kind in its own folder: problems/, voices/, clips/. Each report is a readable .md
// page, its data as .json beside it, and a problem report's screenshot beside that. Reports already downloaded
// are skipped, so run it as often as you like. Then:
//   - reports/all.json holds every report of every kind, newest first, in one file to paste into a chat;
//   - content/reviewed.json gets every review's marks (newest verdict per clip wins): commit it, and the review
//     pages show only clips that are new, changed or still marked wrong.
// Needs `pnpm exec wrangler login` once on this machine.
//
//   pnpm reports               download new reports
//   pnpm reports --delete-all  at the end of the trial: delete every report and screenshot from Cloudflare (the
//                              privacy notice promises this). Asks first. Local copies stay until you delete them.
import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createInterface } from 'node:readline/promises'
import type { FeedbackReport } from '../shared/utils/feedback'
import type { ReviewReport } from '../shared/utils/reviewReport'
import { mergeReviewed, parseReviewed, type ReviewedFile } from '../app/utils/clipReview'

const DIR = 'reports'
const REVIEWED = 'content/reviewed.json'
const EXT: Record<string, string> = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp' }
/** Folder per kind. Keys from Stage 6.5 (report:) were problem reports. */
const FOLDERS: Record<string, string> = { problem: 'problems', report: 'problems', voices: 'voices', clips: 'clips' }

export type AnyReport = (FeedbackReport & { kind: 'problem' }) | ReviewReport

function wrangler(args: string[]): Buffer {
  // No banner each time (Stage 6.5.1: one "cf 1.0" notice per key).
  return execFileSync('pnpm', ['exec', 'wrangler', 'kv', ...args, '--binding', 'FEEDBACK', '--remote'], {
    maxBuffer: 64 * 1024 * 1024,
    stdio: ['ignore', 'pipe', 'inherit'],
    env: { ...process.env, WRANGLER_HIDE_BANNER: 'true' },
  })
}

function listKeys(): string[] {
  const out = wrangler(['key', 'list']).toString('utf8')
  // wrangler may print notices before the JSON.
  return (JSON.parse(out.slice(out.indexOf('['))) as { name: string }[]).map(k => k.name)
}

/** A report's file name: when it came in, its kind and the start of its id. */
export const reportBase = (r: { receivedAt: string, id: string }, kind: string) => `${r.receivedAt.replace(/[:.]/g, '-')}-${kind}-${r.id.slice(0, 8)}`

/** A problem report as a page to read. */
export function problemMarkdown(r: FeedbackReport, shotFile: string | null): string {
  return [
    `# ${r.type}: ${r.message.split('\n')[0]!.slice(0, 80)}`,
    '',
    `- Received: ${r.receivedAt}`,
    `- Reference: ${r.id.slice(0, 8)} (${r.id})`,
    `- Contact: ${r.contact ?? 'none given'}`,
    shotFile ? `- Screenshot: ![screenshot](./${shotFile})` : '- Screenshot: none',
    '',
    '## Message',
    '',
    r.message,
    '',
    '## Details',
    '',
    ...Object.entries(r.context).map(([k, v]) => `- ${k}: ${v}`),
    '',
  ].join('\n')
}

/** A review as a page to read: who, how far, the voice chosen, and every clip marked wrong. */
export function reviewMarkdown(r: ReviewReport): string {
  const wrong = r.marks.filter(m => m.verdict === 'wrong')
  const ok = r.marks.length - wrong.length
  return [
    `# ${r.kind === 'voices' ? 'Voice choice' : 'Clip check'} from ${r.reviewer}${r.partial ? ' (part-way)' : ''}`,
    '',
    `- Received: ${r.receivedAt}`,
    `- Reference: ${r.id.slice(0, 8)} (${r.id})`,
    `- Marked: ${r.marks.length} of ${r.total} shown (${ok} OK, ${wrong.length} wrong)`,
    ...(r.kind === 'voices' ? [`- Voice chosen: ${r.favourite ?? 'none yet'}`] : []),
    `- App version: ${r.appVersion}`,
    '',
    '## Marked wrong',
    '',
    ...(wrong.length ? wrong.map(m => `- ${m.key}: ${m.note || '(no note)'}`) : ['None.']),
    '',
    ...(r.comment ? ['## Anything else', '', r.comment, ''] : []),
  ].join('\n')
}

/** Every downloaded report, newest first. */
export function allReports(dir = DIR): AnyReport[] {
  if (!existsSync(dir)) return []
  const out: AnyReport[] = []
  for (const folder of readdirSync(dir, { withFileTypes: true }).filter(d => d.isDirectory())) {
    for (const file of readdirSync(join(dir, folder.name)).filter(f => f.endsWith('.json'))) {
      out.push(JSON.parse(readFileSync(join(dir, folder.name, file), 'utf8')) as AnyReport)
    }
  }
  return out.sort((a, b) => b.receivedAt.localeCompare(a.receivedAt))
}

/** Every review's marks folded into the record, oldest first so the newest verdict wins. */
export function reviewedFrom(reports: readonly AnyReport[], start: ReviewedFile): ReviewedFile {
  let reviewed = start
  for (const r of [...reports].reverse()) {
    if (r.kind === 'voices' || r.kind === 'clips') reviewed = mergeReviewed(reviewed, r.marks, r.receivedAt)
  }
  return reviewed
}

async function deleteAll() {
  const keys = listKeys()
  const rl = createInterface({ input: process.stdin, output: process.stdout })
  const answer = await rl.question(`Delete all ${keys.length} reports and screenshots from Cloudflare? Type "delete" to go on: `)
  rl.close()
  if (answer.trim() !== 'delete') return console.log('Nothing deleted.')
  if (!keys.length) return console.log('Nothing to delete.')
  // One request for them all, not one per key.
  const tmp = mkdtempSync(join(tmpdir(), 'reports-'))
  const file = join(tmp, 'keys.json')
  writeFileSync(file, JSON.stringify(keys))
  try {
    wrangler(['bulk', 'delete', file, '--force'])
  }
  finally {
    rmSync(tmp, { recursive: true, force: true })
  }
  console.log(`Deleted ${keys.length} keys.`)
}

async function download() {
  let added = 0
  for (const key of listKeys()) {
    const prefix = key.slice(0, key.indexOf(':'))
    const folder = FOLDERS[prefix]
    if (!folder) continue
    mkdirSync(join(DIR, folder), { recursive: true })
    const id = key.slice(key.lastIndexOf(':') + 1)
    // Already downloaded: the id is in the file name.
    if (readdirSync(join(DIR, folder)).some(f => f.endsWith(`-${id.slice(0, 8)}.json`))) continue
    const raw = JSON.parse(wrangler(['key', 'get', key, '--text']).toString('utf8')) as Record<string, unknown>
    const kind = prefix === 'report' ? 'problem' : prefix
    const report = { ...raw, kind } as AnyReport
    const base = reportBase(report, kind)
    if (report.kind === 'problem') {
      let shotFile: string | null = null
      if (report.screenshot) {
        shotFile = `${base}.${EXT[report.screenshotType ?? ''] ?? 'img'}`
        writeFileSync(join(DIR, folder, shotFile), wrangler(['key', 'get', report.screenshot]))
      }
      writeFileSync(join(DIR, folder, `${base}.md`), problemMarkdown(report, shotFile))
    }
    else writeFileSync(join(DIR, folder, `${base}.md`), reviewMarkdown(report))
    writeFileSync(join(DIR, folder, `${base}.json`), `${JSON.stringify(report, null, 2)}\n`)
    added++
  }
  const reports = allReports()
  writeFileSync(join(DIR, 'all.json'), `${JSON.stringify(reports, null, 2)}\n`)
  const before = existsSync(REVIEWED) ? parseReviewed(JSON.parse(readFileSync(REVIEWED, 'utf8'))) : { marks: {} }
  const reviewed = reviewedFrom(reports, before)
  const sorted: ReviewedFile = { marks: Object.fromEntries(Object.entries(reviewed.marks).sort(([a], [b]) => a.localeCompare(b))) }
  writeFileSync(REVIEWED, `${JSON.stringify(sorted, null, 2)}\n`)
  console.log(`${added ? `${added} new report${added === 1 ? '' : 's'}` : 'No new reports'}. ${reports.length} in all: ${DIR}/all.json.`)
  console.log(`${REVIEWED}: ${Object.keys(sorted.marks).length} clips reviewed. Commit it so the review pages show only what's new or changed.`)
}

if (import.meta.url === `file://${process.argv[1]}`) {
  await (process.argv.includes('--delete-all') ? deleteAll() : download())
}
