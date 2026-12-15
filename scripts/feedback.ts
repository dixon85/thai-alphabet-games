// pnpm feedback (Stage 6.5): downloads tester reports from Cloudflare (Workers KV) into feedback-reports/, one
// readable .md per report, with its screenshot beside it. Reports already downloaded are skipped, so run it as
// often as you like. Needs `pnpm exec wrangler login` once on this machine.
//
//   pnpm feedback               download new reports
//   pnpm feedback --delete-all  at the end of the trial: delete every report and screenshot from Cloudflare
//                               (the privacy notice promises this). Asks first. Local copies stay until you delete
//                               the folder.
import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createInterface } from 'node:readline/promises'
import type { FeedbackReport } from '../shared/utils/feedback'

const DIR = 'feedback-reports'
const EXT: Record<string, string> = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp' }

function wrangler(args: string[]): Buffer {
  // No banner each time (Stage 6.5.1: one "cf 1.0" notice per key deleted).
  return execFileSync('pnpm', ['exec', 'wrangler', 'kv', ...args, '--binding', 'FEEDBACK', '--remote'], {
    maxBuffer: 64 * 1024 * 1024,
    stdio: ['ignore', 'pipe', 'inherit'],
    env: { ...process.env, WRANGLER_HIDE_BANNER: 'true' },
  })
}

function list(prefix: string): string[] {
  const out = wrangler(['key', 'list', '--prefix', prefix]).toString('utf8')
  // wrangler may print notices before the JSON.
  return (JSON.parse(out.slice(out.indexOf('['))) as { name: string }[]).map(k => k.name)
}

/** One report as a page you can read, newest details last. */
export function reportMarkdown(r: FeedbackReport, shotFile: string | null): string {
  const lines = [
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
  ]
  return lines.join('\n')
}

async function deleteAll() {
  const keys = [...list('report:'), ...list('shot:')]
  const rl = createInterface({ input: process.stdin, output: process.stdout })
  const answer = await rl.question(`Delete all ${keys.length} report and screenshot keys from Cloudflare? Type "delete" to go on: `)
  rl.close()
  if (answer.trim() !== 'delete') return console.log('Nothing deleted.')
  if (!keys.length) return console.log('Nothing to delete.')
  // One request for them all, not one per key.
  const dir = mkdtempSync(join(tmpdir(), 'feedback-'))
  const file = join(dir, 'keys.json')
  writeFileSync(file, JSON.stringify(keys))
  try {
    wrangler(['bulk', 'delete', file, '--force'])
  }
  finally {
    rmSync(dir, { recursive: true, force: true })
  }
  console.log(`Deleted ${keys.length} keys.`)
}

async function download() {
  mkdirSync(DIR, { recursive: true })
  const have = new Set(readdirSync(DIR).filter(f => f.endsWith('.md')))
  let added = 0
  for (const key of list('report:')) {
    const report = JSON.parse(wrangler(['key', 'get', key, '--text']).toString('utf8')) as FeedbackReport
    const base = `${report.receivedAt.replace(/[:.]/g, '-')}-${report.type}-${report.id.slice(0, 8)}`
    if (have.has(`${base}.md`)) continue
    let shotFile: string | null = null
    if (report.screenshot) {
      shotFile = `${base}.${EXT[report.screenshotType ?? ''] ?? 'img'}`
      if (!existsSync(`${DIR}/${shotFile}`)) writeFileSync(`${DIR}/${shotFile}`, wrangler(['key', 'get', report.screenshot]))
    }
    writeFileSync(`${DIR}/${base}.md`, reportMarkdown(report, shotFile))
    added++
  }
  console.log(added ? `${added} new report${added === 1 ? '' : 's'} in ${DIR}/` : 'No new reports.')
}

if (import.meta.url === `file://${process.argv[1]}`) {
  await (process.argv.includes('--delete-all') ? deleteAll() : download())
}
