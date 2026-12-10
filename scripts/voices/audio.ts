// Clip audio with ffmpeg: trims the silence a clip starts with, and encodes it as MP3 (Stage 5.3.5).
//
// Google's voices start each clip with a short silence, and an MP3 encoder adds a little more, so a key's name
// was heard a beat after the key came up. Each clip is trimmed to start within TRIM_KEEP_S of the voice.
// New clips are asked for uncompressed (LINEAR16) and encoded once here; `pnpm voices trim` fixes clips made
// before, without asking Google again.
import { execFile, spawn } from 'node:child_process'
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { promisify } from 'node:util'

/** Quieter than this counts as silence: far below speech, above an encoder's noise. */
export const SILENCE_DB = -50
/** Silence kept before the voice, so its first sound isn't clipped. */
export const TRIM_KEEP_S = 0.01
/** Speech, mono: clear at this rate, and small. */
const BITRATE = '48k'

const run = promisify(execFile)

let checked = false
/** ffmpeg is needed to make or trim clips. */
export async function requireFfmpeg(): Promise<void> {
  if (checked) return
  try {
    await run('ffmpeg', ['-version'])
    checked = true
  }
  catch {
    throw new Error('The voice clips need ffmpeg. In WSL: sudo apt install ffmpeg')
  }
}

/** Runs ffmpeg with the input on stdin and returns stdout. */
function ffmpeg(args: readonly string[], input: Buffer): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const p = spawn('ffmpeg', ['-hide_banner', '-loglevel', 'error', ...args], { stdio: ['pipe', 'pipe', 'pipe'] })
    const out: Buffer[] = []
    const err: Buffer[] = []
    p.stdout.on('data', (d: Buffer) => out.push(d))
    p.stderr.on('data', (d: Buffer) => err.push(d))
    p.on('error', reject)
    p.on('close', code => (code === 0 ? resolve(Buffer.concat(out)) : reject(new Error(`ffmpeg: ${Buffer.concat(err).toString().trim()}`))))
    p.stdin.on('error', () => { /* ffmpeg closed early: its exit code reports why */ })
    p.stdin.end(input)
  })
}

/**
 * Any audio ffmpeg reads (WAV from Google, or an MP3 made before) → MP3 starting with the voice.
 *
 * Written to a file, not a pipe: an MP3 encoder starts every file with about 50 ms of its own padding, and only
 * a file lets ffmpeg go back and write the header (LAME/Xing) that tells players how much to skip.
 */
export async function trimmedMp3(audio: Buffer): Promise<Buffer> {
  const dir = await mkdtemp(join(tmpdir(), 'clip-'))
  try {
    const out = join(dir, 'clip.mp3')
    await ffmpeg([
      '-i', 'pipe:0',
      '-af', `silenceremove=start_periods=1:start_threshold=${SILENCE_DB}dB:start_silence=${TRIM_KEEP_S}`,
      '-ac', '1', '-codec:a', 'libmp3lame', '-b:a', BITRATE,
      out,
    ], audio)
    return await readFile(out)
  }
  finally {
    await rm(dir, { recursive: true, force: true })
  }
}

/** Seconds of silence before the voice (as ffmpeg's silencedetect hears it). */
export async function leadingSilence(audio: Buffer): Promise<number> {
  const p = spawn('ffmpeg', ['-hide_banner', '-i', 'pipe:0', '-af', `silencedetect=noise=${SILENCE_DB}dB:d=0.001`, '-f', 'null', '-'], { stdio: ['pipe', 'ignore', 'pipe'] })
  const err: Buffer[] = []
  p.stderr.on('data', (d: Buffer) => err.push(d))
  p.stdin.on('error', () => {})
  p.stdin.end(audio)
  await new Promise(resolve => p.on('close', resolve))
  const log = Buffer.concat(err).toString()
  // Silence from the very start ends at the first silence_end; no silence at 0 means the voice starts at once.
  const start = /silence_start: (-?[\d.]+)/.exec(log)
  const end = /silence_end: ([\d.]+)/.exec(log)
  return start && Number(start[1]) <= 0.001 && end ? Number(end[1]) : 0
}
