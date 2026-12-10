import { recordedItems, spokenText } from '#content/audio'
import { clipUrl, playClip, preloadClips, stopClip, unlockClipsOnInput } from '~/utils/clipPlayer'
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
    synth.speak(u)
    return true
  }
  catch {
    return false
  }
}

/** The clip playing now through <audio> (only where Web Audio can't play it). Each new sound stops it. */
let current: HTMLAudioElement | null = null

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

/** Counts play requests, so a sound overtaken while waiting for the speakers to wake is dropped. */
let playCount = 0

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
    // Only the latest sound plays after the wake-up wait (typing fast in the first second), as each new
    // sound cuts off the last one anyway.
    const mine = ++playCount
    await keepAwakeReady()
    if (mine !== playCount) return 'none'
    stopAll()
    if (recordedItems.has(itemId) && await playRecording(itemId)) return 'recording'
    const spoken = text ?? spokenText(itemId)
    if (spoken && speak(spoken, settings.settings.voiceName, settings.settings.speechRate)) return 'voice'
    return 'none'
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
    preload,
  }
}
