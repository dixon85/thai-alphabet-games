// Google Cloud Text-to-Speech over its REST API (v1), with Node's own fetch: no client library to install.
import { execFileSync } from 'node:child_process'
import { requireFfmpeg, trimmedMp3 } from './audio'
import { LANGUAGE, type VoiceInfo } from './plan'

const API = 'https://texttospeech.googleapis.com/v1'

/**
 * Credentials, in this order:
 * 1. GOOGLE_TTS_API_KEY: an API key restricted to the Cloud Text-to-Speech API (DEPLOY.md → Voice clips).
 * 2. The gcloud CLI's own sign-in (`gcloud auth login`), with GOOGLE_CLOUD_PROJECT naming the project to bill.
 * Both are read from the environment or from .env, which git ignores.
 */
function authHeaders(): Record<string, string> {
  const key = process.env.GOOGLE_TTS_API_KEY
  if (key) return { 'x-goog-api-key': key }
  const project = process.env.GOOGLE_CLOUD_PROJECT
  let token: string
  try {
    token = execFileSync('gcloud', ['auth', 'print-access-token'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim()
  }
  catch {
    throw new Error('No credentials: put GOOGLE_TTS_API_KEY in .env (see DEPLOY.md → Voice clips), or sign in with `gcloud auth login` and set GOOGLE_CLOUD_PROJECT.')
  }
  if (!project) throw new Error('Signed in with gcloud, but GOOGLE_CLOUD_PROJECT is not set: add your project id to .env.')
  return { 'authorization': `Bearer ${token}`, 'x-goog-user-project': project }
}

async function call<T>(path: string, init: RequestInit = {}): Promise<T> {
  const res = await fetch(`${API}/${path}`, {
    ...init,
    headers: { 'content-type': 'application/json; charset=utf-8', ...authHeaders(), ...init.headers },
  })
  if (!res.ok) {
    const body = await res.text()
    let message = body
    try {
      message = (JSON.parse(body) as { error?: { message?: string } }).error?.message ?? body
    }
    catch { /* not JSON: keep the text */ }
    throw new Error(`Text-to-Speech ${res.status}: ${message}`)
  }
  return await res.json() as T
}

export async function listVoices(): Promise<VoiceInfo[]> {
  const { voices = [] } = await call<{ voices?: VoiceInfo[] }>(`voices?languageCode=${LANGUAGE}`)
  return voices
}

/**
 * Plain text in (not SSML: Chirp 3 HD voices read plain text), MP3 bytes out. Asked for uncompressed audio,
 * then trimmed and encoded once by ffmpeg (audio.ts), so the clip starts with the voice and isn't compressed twice.
 */
export async function synthesize(text: string, voice: string): Promise<Buffer> {
  await requireFfmpeg()
  const { audioContent } = await call<{ audioContent: string }>('text:synthesize', {
    method: 'POST',
    body: JSON.stringify({
      input: { text },
      voice: { languageCode: LANGUAGE, name: voice },
      audioConfig: { audioEncoding: 'LINEAR16' },
    }),
  })
  return trimmedMp3(Buffer.from(audioContent, 'base64'))
}
