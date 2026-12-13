import type { Page } from '@playwright/test'

// Shared by the end-to-end tests: a stand-in Thai voice, and saved progress and settings as a returning
// learner's browser has them.

/**
 * A stand-in Thai device voice that logs what it says ("say:<text>") and reports each sound's end after `ms`.
 * Items with a recording play as clips instead, logged as "clip:<item id>": which one plays depends on the
 * checkout (public/audio and content/recorded.json), so a test accepts either (heard()).
 */
export async function fakeThaiVoice(page: Page, ms = 150) {
  await page.addInitScript((ms) => {
    const said: string[] = []
    ;(window as unknown as { said: string[] }).said = said
    const voice = { name: 'Test Thai', lang: 'th-TH', default: false, localService: true, voiceURI: 'test-thai' }
    class Utterance {
      text: string
      lang = ''
      voice: unknown = null
      rate = 1
      onend: (() => void) | null = null
      onerror: (() => void) | null = null
      constructor(text: string) {
        this.text = text
      }
    }
    let current: Utterance | null = null
    let timer: ReturnType<typeof setTimeout> | undefined
    const synth = {
      speaking: false,
      pending: false,
      paused: false,
      onvoiceschanged: null,
      getVoices: () => [voice],
      speak(u: Utterance) {
        said.push(`say:${u.text}`)
        current = u
        synth.speaking = true
        timer = setTimeout(() => {
          synth.speaking = false
          current = null
          u.onend?.()
        }, ms)
      },
      cancel() {
        clearTimeout(timer)
        synth.speaking = false
        const u = current
        current = null
        u?.onerror?.()
      },
      pause() {},
      resume() {},
      addEventListener() {},
      removeEventListener() {},
    }
    Object.defineProperty(window, 'speechSynthesis', { value: synth, configurable: true })
    Object.defineProperty(window, 'SpeechSynthesisUtterance', { value: Utterance, configurable: true })

    // Recorded clips play through Web Audio instead (a checkout with public/audio): each buffer is traced back
    // to the file it came from, so a clip starting is logged as "clip:<item id>" in the same list.
    const fileOf = new WeakMap<object, string>()
    const arrayBuffer = Response.prototype.arrayBuffer
    Response.prototype.arrayBuffer = async function () {
      const data = await arrayBuffer.call(this)
      fileOf.set(data, this.url)
      return data
    }
    const decode = BaseAudioContext.prototype.decodeAudioData
    BaseAudioContext.prototype.decodeAudioData = function (data: ArrayBuffer, ...rest: unknown[]) {
      const url = fileOf.get(data)
      return (decode as (d: ArrayBuffer, ...r: unknown[]) => Promise<AudioBuffer>).call(this, data, ...rest).then((buffer) => {
        if (url) fileOf.set(buffer, url)
        return buffer
      })
    } as typeof decode
    const start = AudioBufferSourceNode.prototype.start
    AudioBufferSourceNode.prototype.start = function (...args: Parameters<typeof start>) {
      const url = this.buffer ? fileOf.get(this.buffer) : undefined
      if (url) said.push(`clip:${url.split('/').pop()!.replace(/\.mp3$/, '')}`)
      return start.apply(this, args)
    }
  }, ms)
}

/** Saved progress and settings, as a returning learner's browser has them. */
export async function seed(page: Page, opts: { lessons?: string[], at?: number, seenTips?: string[], shortcuts?: boolean }) {
  await page.addInitScript((o) => {
    if (sessionStorage.getItem('seeded')) return
    sessionStorage.setItem('seeded', '1')
    const at = o.at ?? Date.now()
    const lessons = Object.fromEntries((o.lessons ?? []).map(id => [id, { accuracy: 1, newItemAccuracy: 1, firstAt: at, at }]))
    localStorage.setItem('tag:v1:progress', JSON.stringify({ schemaVersion: 1, data: {
      bests: {}, attempts: [], lessons, results: [], mastery: {}, placement: null, typing: 'yes', openLesson: null, openPractice: null, carryOver: {}, updatedAt: at,
    } }))
    const settings: Record<string, unknown> = { seenTips: o.seenTips ?? [] }
    if (o.shortcuts !== undefined) settings.keyboardShortcuts = o.shortcuts
    localStorage.setItem('tag:v1:settings', JSON.stringify({ schemaVersion: 1, data: settings }))
  }, opts)
}

