import { spokenText } from '#content/audio'
import { recordedItems } from '#content/recordedItems'
import { SOUND_BACKSTOP_MS } from '~/utils/playInTurn'
import { clipFinished, clipUrl, playClip, preloadClips, stopClip, unlockClipsOnInput } from '~/utils/clipPlayer'
import { playInTurn, type InTurnSound } from '~/utils/playInTurn'
import { holdKeepAwake, keepAwakeReady, setKeepAwakeEnabled } from '~/utils/keepAwake'

export type AudioSource = 'recording' | 'voice' | 'none'

const thaiVoices = ref<SpeechSynthesisVoice[]>([])
const voicesLoaded = ref(false)
let initialised = false

function loadVoices() {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    voicesLoaded.value = true
    return
  }
  try {
    thaiVoices.value = window.speechSynthesis.getVoices().filter(v => /^th\b/i.test(v.lang))
  }
  catch {
    thaiVoices.value = []
  }
  voicesLoaded.value = true
}

function init() {
  if (initialised || typeof window === 'undefined') return
  initialised = true
  loadVoices()
  if ('speechSynthesis' in window) {
    window.speechSynthesis.addEventListener('voiceschanged', loadVoices)
  }
}

function activeVoice(name: string | null): SpeechSynthesisVoice | undefined {
  const voices = thaiVoices.value
  return voices.find(v => v.name === name) ?? voices[0]
}

/** Resolves when the device voice's last utterance has ended (or failed, or was cancelled). */
let speechDone: Promise<void> = Promise.resolve()

/**
 * Speak with the device's Thai voice. Only cancels when something is playing: Chrome can drop the start of
 * speech that begins straight after a cancel. (Speakers that sleep and clip the start of a sound are handled
 * by utils/keepAwake.ts, which replaced a silent warm-up word that was too short and only played once.)
 */
function speak(text: string, voiceName: string | null, rate: number): boolean {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return false
  const voice = activeVoice(voiceName)
  if (!voice) return false
  try {
    const synth = window.speechSynthesis
    if (synth.speaking || synth.pending) synth.cancel()
    const u = new SpeechSynthesisUtterance(text)
    u.lang = 'th-TH'
    u.voice = voice
    u.rate = rate
    speechDone = new Promise<void>((resolve) => {
      u.onend = () => resolve()
      u.onerror = () => resolve()
    })
    synth.speak(u)
    return true
  }
  catch {
    return false
  }
}

/** The clip playing now through <audio> (only where Web Audio can't play it). Each new sound stops it. */
let current: HTMLAudioElement | null = null

/** Resolves when whatever is sounding now has finished: a clip, an <audio> clip, or the device voice. */
function finished(): Promise<void> {
  if (current && !current.paused && !current.ended) {
    const audio = current
    return new Promise(resolve => ['ended', 'pause', 'error'].forEach(type => audio.addEventListener(type, () => resolve(), { once: true })))
  }
  return Promise.all([clipFinished(), speechDone]).then(() => {})
}

/** Stops whatever is sounding: a clip, or the device voice. Each new sound stops the last, so fast typing never layers clips. */
function stopAll() {
  stopClip()
  if (current) {
    current.pause()
    current = null
  }
  try {
    const synth = typeof window !== 'undefined' && 'speechSynthesis' in window ? window.speechSynthesis : null
    if (synth && (synth.speaking || synth.pending)) synth.cancel()
  }
  catch { /* no speech */ }
}

async function playRecording(itemId: string): Promise<boolean> {
  if (await playClip(itemId)) return true
  try {
    const audio = new Audio(clipUrl(itemId))
    current = audio
    await audio.play()
    return true
  }
  catch {
    return false
  }
}

/** `promise`'s value, or undefined if it hasn't settled within SOUND_BACKSTOP_MS. */
function withinBackstop<T>(promise: Promise<T>): Promise<T | undefined> {
  return Promise.race([promise, new Promise<undefined>(resolve => setTimeout(() => resolve(undefined), SOUND_BACKSTOP_MS))])
}

/** Counts play requests, so a sound overtaken while waiting for the speakers to wake is dropped. */
let playCount = 0
/** Counts "play in turn" runs: any other sound, or Stop, ends the run in progress. */
let inTurnRun = 0
/** A card's sounds are playing one after another (its Play all button shows Stop). */
const playingInTurn = ref(false)
/** The item sounding now (a letter, a vowel, a word's phrase id), for the ring on what's playing; null when quiet. */
const nowPlaying = ref<string | null>(null)

let settingWatched = false
function watchKeepAwakeSetting(settings: ReturnType<typeof useSettingsStore>) {
  if (settingWatched) return
  settingWatched = true
  // Detached, so the watch outlives the component that happened to call useAudio first.
  effectScope(true).run(() => watch(() => settings.settings.keepSpeakersAwake, on => setKeepAwakeEnabled(on), { immediate: true }))
}

/**
 * All sound goes through here: a recorded clip if one exists, otherwise the device's Thai voice,
 * otherwise nothing (and the UI says why). Call `play` from a click or key handler so browsers allow audio.
 */
export function useAudio() {
  init()
  const settings = useSettingsStore()

  // Anything that can play sound keeps the speakers awake while it's on screen (Settings can switch it off).
  if (import.meta.client && getCurrentInstance()) {
    let release: (() => void) | undefined
    onMounted(() => (release = holdKeepAwake()))
    onBeforeUnmount(() => release?.())
  }
  if (import.meta.client) {
    watchKeepAwakeSetting(settings)
    unlockClipsOnInput()
  }

  const hasThaiVoice = computed(() => thaiVoices.value.length > 0)

  function canPlay(itemId: string): boolean {
    return recordedItems.has(itemId) || hasThaiVoice.value
  }

  /** Play an item by id. `text` is used for items without their own spoken form, such as an example word. */
  async function play(itemId: string, text?: string): Promise<AudioSource> {
    inTurnRun += 1
    playingInTurn.value = false
    return playOne(itemId, text)
  }

  async function playOne(itemId: string, text?: string): Promise<AudioSource> {
    // Only the latest sound plays after the wake-up wait (typing fast in the first second), as each new
    // sound cuts off the last one anyway.
    const mine = ++playCount
    // Marked from the moment it's asked for, not once it starts (Stage 6.5.1): while a clip loads the page isn't
    // quiet, so Next, which waits for quiet, can't be enabled and then ignore the press as the sound begins.
    nowPlaying.value = itemId
    await keepAwakeReady()
    if (mine !== playCount) return 'none'
    stopAll()
    let source: AudioSource = 'none'
    if (recordedItems.has(itemId)) {
      // Starting is bounded too (Stage 6.5.1): fetching, decoding and waking the audio can stall (a slow
      // connection, a busy phone), and the 8 s limit below only began once a sound was playing, so a stalled
      // start held Play all, and what waits for it, for good. Past the limit the clip is given up (stopAll drops
      // a late start) and the device voice, if any, says it instead.
      const started = await withinBackstop(playRecording(itemId))
      if (started) source = 'recording'
      else if (started === undefined && mine === playCount) stopAll()
    }
    // Overtaken while the clip was starting (another sound, or Stop): the voice mustn't speak over it.
    if (source === 'none' && mine !== playCount) return 'none'
    if (source === 'none') {
      const spoken = text ?? spokenText(itemId)
      if (spoken && speak(spoken, settings.settings.voiceName, settings.settings.speechRate)) source = 'voice'
    }
    if (source === 'none' && mine === playCount) nowPlaying.value = null
    if (source !== 'none' && mine === playCount) {
      // Marked until it finishes, or another sound (or Stop) takes over; 8 s at most, as for Play all, so a sound
      // that never reports its end can't hold up what waits for it (the introduction's Next: Stage 6.4.2).
      void Promise.race([finished(), new Promise<void>(resolve => setTimeout(resolve, SOUND_BACKSTOP_MS))]).then(() => {
        if (mine === playCount) nowPlaying.value = null
      })
    }
    return source
  }

  /**
   * Play an item and resolve once it has finished (Stage 6.4.2: a card's Continue waits for the name to be heard,
   * not just started). A sound that never reports its end can't hold things up for more than 8 s.
   */
  async function playToEnd(itemId: string, text?: string): Promise<AudioSource> {
    const source = await play(itemId, text)
    if (source !== 'none') await Promise.race([finished(), new Promise<void>(resolve => setTimeout(resolve, SOUND_BACKSTOP_MS))])
    return source
  }

  /**
   * Play several sounds one after another (a vowel and its example words: Play all, or R). Any other sound,
   * or `stop`, ends it. Resolves true if every sound played.
   */
  async function playAll(sounds: readonly InTurnSound[]): Promise<boolean> {
    const run = ++inTurnRun
    playingInTurn.value = true
    const done = await playInTurn(sounds, {
      play: s => playOne(s.id, s.text),
      // A sound that never reports its end (a voice that fails quietly) can't hold up the rest.
      finished: () => Promise.race([finished(), new Promise<void>(resolve => setTimeout(resolve, SOUND_BACKSTOP_MS))]),
      wait: ms => new Promise(resolve => setTimeout(resolve, ms)),
      cancelled: () => run !== inTurnRun,
    })
    if (run === inTurnRun) playingInTurn.value = false
    return done
  }

  /** Stop every sound, including a Play all in progress. */
  function stop() {
    inTurnRun += 1
    playCount += 1
    playingInTurn.value = false
    nowPlaying.value = null
    stopAll()
  }

  /** Decode these items' clips now, so each plays at once (typing: every key's name as it comes up). */
  function preload(itemIds: Iterable<string>) {
    if (import.meta.client) preloadClips([...itemIds].filter(id => recordedItems.has(id)))
  }

  return {
    thaiVoices: readonly(thaiVoices),
    voicesLoaded: readonly(voicesLoaded),
    hasThaiVoice,
    canPlay,
    play,
    playToEnd,
    playAll,
    stop,
    playingInTurn: readonly(playingInTurn),
    nowPlaying: readonly(nowPlaying),
    preload,
  }
}
