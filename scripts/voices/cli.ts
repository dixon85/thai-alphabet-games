// Voice clips for every letter, vowel and key name (Stage 5.2), made with Google Cloud Text-to-Speech.
// Runs on the developer's machine, never in the build: `pnpm voices <command>`. README.md → Voice clips.
//
//   pnpm voices list                        the female Thai Chirp 3 HD voices
//   pnpm voices audition [--voices A,B]     the tricky names in each of them → public/voice-review/
//   pnpm voices generate --voice Kore       every clip (names, words, syllables, examples, chants) → public/audio/, and content/recorded.json
//   pnpm voices generate --only fo_fa,do_dek    regenerate a few (after a respelling)
//   pnpm voices generate --force            regenerate all
//   pnpm voices try "สระอา" "สระ อา" [--voices Kore,Aoede]   hear any spellings → voice-try/ (not committed)
//   pnpm voices trim                        trim the silence clips made before 5.3.5 start with (no Google calls)
//
// Making and trimming clips needs ffmpeg (sudo apt install ffmpeg).
import { existsSync } from 'node:fs'
import { mkdir, readdir, readFile, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { parseArgs } from 'node:util'
import { spokenText } from '../../content/audio'
import { recordedClips } from '../../content/recordedClips'
import { allClips } from '../../content/clips'
import {
  AUDITION_IDS, auditionVoices, fullVoiceName, nextRecorded, planGeneration, shortVoiceName, TRIM_VERSION, unknownIds,
  type AuditionManifest, type Clip,
} from './plan'
import { leadingSilence, requireFfmpeg, trimmedMp3 } from './audio'
import { listVoices, synthesize } from './tts'

const ROOT = join(import.meta.dirname, '..', '..')
const AUDIO_DIR = join(ROOT, 'public', 'audio')
const REVIEW_DIR = join(ROOT, 'public', 'voice-review')
const RECORDED_FILE = join(ROOT, 'content', 'recorded.json')
const TRY_DIR = join(ROOT, 'voice-try')

/** Requests in flight at once: quick, and far below the API's per-minute quota. */
const PARALLEL = 4

function clipsFor(ids: readonly string[]): Clip[] {
  return ids.map(id => ({ id, text: spokenText(id, 'recording') ?? '' })).filter(c => c.text)
}

async function inParallel<T>(items: readonly T[], work: (item: T) => Promise<void>): Promise<void> {
  let next = 0
  await Promise.all(Array.from({ length: Math.min(PARALLEL, items.length) }, async () => {
    while (next < items.length) await work(items[next++]!)
  }))
}

async function list() {
  const voices = auditionVoices(await listVoices())
  console.log(`${voices.length} female Thai Chirp 3 HD voices:\n${voices.map(v => `  ${shortVoiceName(v)}`).join('\n')}`)
}

async function audition(chosen: string | undefined) {
  const voices = chosen ? chosen.split(',').map(v => fullVoiceName(v.trim())) : auditionVoices(await listVoices())
  if (!voices.length) throw new Error('No female Thai Chirp 3 HD voices found.')
  const items = clipsFor(AUDITION_IDS)
  await rm(REVIEW_DIR, { recursive: true, force: true })
  const jobs = voices.flatMap(voice => items.map(item => ({ voice, item })))
  let done = 0
  await inParallel(jobs, async ({ voice, item }) => {
    const dir = join(REVIEW_DIR, shortVoiceName(voice))
    await mkdir(dir, { recursive: true })
    await writeFile(join(dir, `${item.id}.mp3`), await synthesize(item.text, voice))
    process.stdout.write(`\r${++done} of ${jobs.length} audition clips`)
  })
  const manifest: AuditionManifest = { voices: voices.map(shortVoiceName), items }
  await writeFile(join(REVIEW_DIR, 'audition.json'), `${JSON.stringify(manifest, null, 2)}\n`)
  console.log(`\n${voices.length} voices × ${items.length} names in public/voice-review. Push, then open /review/clips on the trial site.`)
}

/**
 * Reads any texts in one or more voices, to compare spellings before changing content/audio.ts. Each run
 * replaces voice-try/ (git-ignored): 1-Kore.mp3 is the first text in Kore, and so on.
 */
async function tryTexts(texts: readonly string[], voicesArg: string | undefined) {
  if (!texts.length) throw new Error('Give the texts to try in quotes: pnpm voices try "สระอา" "สระ อา"')
  const voiceNames = voicesArg ?? recordedClips.voice
  if (!voiceNames) throw new Error('Name the voices to try: --voices Kore,Aoede')
  const voices = voiceNames.split(',').map(v => fullVoiceName(v.trim()))
  await rm(TRY_DIR, { recursive: true, force: true })
  await mkdir(TRY_DIR, { recursive: true })
  const jobs = texts.flatMap((text, i) => voices.map(voice => ({ text, voice, file: `${i + 1}-${shortVoiceName(voice)}.mp3` })))
  await inParallel(jobs, async ({ text, voice, file }) => {
    await writeFile(join(TRY_DIR, file), await synthesize(text, voice))
  })
  console.log(texts.map((t, i) => `  ${i + 1}: ${t}`).join('\n'))
  console.log(`${jobs.length} files in voice-try/. Open the folder from Windows with: explorer.exe voice-try`)
}

async function generate(voiceArg: string | undefined, onlyArg: string | undefined, force: boolean) {
  const voiceName = voiceArg ?? recordedClips.voice
  if (!voiceName) throw new Error('Choose the voice the first time: pnpm voices generate --voice <Name>')
  const voice = fullVoiceName(voiceName)
  const only = onlyArg?.split(',').map(s => s.trim()).filter(Boolean)
  // Every letter, sound, vowel and key name, and every word, syllable, example and chant (content/clips.ts).
  const items: Clip[] = allClips().map(c => ({ id: c.id, text: c.text }))
  const unknown = only ? unknownIds(only, items) : []
  if (unknown.length) throw new Error(`Not a clip: ${unknown.join(', ')}. The ids are in the review notes (letters, vowels and keys also in content/letters.ts, vowels.ts and keyNames.ts).`)
  if (only && recordedClips.voice && recordedClips.voice !== voice) {
    throw new Error(`The clips are in ${shortVoiceName(recordedClips.voice)}. Changing voice regenerates every clip: run without --only.`)
  }

  const existing = new Set(existsSync(AUDIO_DIR) ? (await readdir(AUDIO_DIR)).filter(f => f.endsWith('.mp3')).map(f => f.slice(0, -4)) : [])
  const missing = new Set(items.map(i => i.id).filter(id => !existing.has(id)))
  const plan = planGeneration(items, recordedClips, voice, { only, force, missing })
  // Files left by an earlier voice or by items that no longer exist are deleted, so public/audio holds exactly
  // the clips in recorded.json.
  const keep = new Set([...plan.unchanged, ...plan.generate.map(c => c.id)])
  const stale = [...existing].filter(id => !keep.has(id))

  await mkdir(AUDIO_DIR, { recursive: true })
  let done = 0
  const made: Clip[] = []
  try {
    await inParallel(plan.generate, async (clip) => {
      await writeFile(join(AUDIO_DIR, `${clip.id}.mp3`), await synthesize(clip.text, voice))
      made.push(clip)
      process.stdout.write(`\r${++done} of ${plan.generate.length} clips`)
    })
  }
  finally {
    // Saved even when a request fails part-way, so the next run only does what's left.
    if (made.length || stale.length || plan.remove.length) {
      for (const id of stale) await rm(join(AUDIO_DIR, `${id}.mp3`), { force: true })
      const next = nextRecorded(recordedClips, voice, made, [...plan.remove, ...stale])
      await writeFile(RECORDED_FILE, `${JSON.stringify(next, null, 2)}\n`)
    }
  }
  console.log(`\n${shortVoiceName(voice)}: ${made.length} made, ${plan.unchanged.length} unchanged, ${stale.length} old file(s) deleted.`)
  if (recordedClips.voice === voice && recordedClips.trimmed !== TRIM_VERSION && plan.unchanged.length) {
    console.log('Some clips were made before trimming: run pnpm voices trim.')
  }
}

/**
 * Trims the silence at the start of the clips already in public/audio, on this machine (no Google calls).
 * A clip that already starts with the voice is left as it is, so running it twice changes nothing.
 */
async function trim() {
  await requireFfmpeg()
  const ids = Object.keys(recordedClips.clips)
  if (!ids.length) throw new Error('No clips yet: pnpm voices generate --voice <Name>')
  let changed = 0
  let removedS = 0
  let done = 0
  await inParallel(ids, async (id) => {
    const file = join(AUDIO_DIR, `${id}.mp3`)
    const before = await readFile(file)
    const silence = await leadingSilence(before)
    if (silence > 0.02) {
      await writeFile(file, await trimmedMp3(before))
      changed++
      removedS += silence
    }
    process.stdout.write(`\r${++done} of ${ids.length} clips checked`)
  })
  await writeFile(RECORDED_FILE, `${JSON.stringify({ ...recordedClips, trimmed: TRIM_VERSION }, null, 2)}\n`)
  const average = changed ? Math.round((removedS / changed) * 1000) : 0
  console.log(`\n${changed} of ${ids.length} clips trimmed${changed ? `, ${average} ms of silence removed on average` : ''}.`)
}

async function main() {
  try {
    process.loadEnvFile(join(ROOT, '.env'))
  }
  catch { /* no .env: the environment may already have the credentials */ }

  const { positionals, values } = parseArgs({
    allowPositionals: true,
    options: {
      voice: { type: 'string' },
      voices: { type: 'string' },
      only: { type: 'string' },
      force: { type: 'boolean', default: false },
    },
  })
  const command = positionals[0]
  if (command === 'list') return list()
  if (command === 'audition') return audition(values.voices)
  if (command === 'generate') return generate(values.voice, values.only, values.force)
  if (command === 'try') return tryTexts(positionals.slice(1), values.voices ?? values.voice)
  if (command === 'trim') return trim()
  console.log('Usage: pnpm voices list | audition [--voices A,B] | generate [--voice Name] [--only id,id] [--force] | try "text" "text" [--voices A,B] | trim')
  process.exitCode = 1
}

main().catch((error: unknown) => {
  console.error(`\n${error instanceof Error ? error.message : String(error)}`)
  process.exitCode = 1
})
