/**
 * Keeps the sound output awake while a page that plays sound is open.
 *
 * Some speakers switch themselves off after a few seconds of silence and take about a second to come back, so
 * the start of the next sound is lost ("ngɔɔ nguu" heard as "…nguu"). Monitor and TV speakers over HDMI do this,
 * and so do many Bluetooth headphones. Near-silence isn't enough for some of them (a monitor treated it as
 * silence), so this plays a real tone that nobody can hear: 10 Hz, below human hearing, at 1% volume.
 *
 * - It starts on the first click or key press on a page that can play sound (browsers only allow audio after
 *   one), and the speech voice goes through the same speakers, so they're awake for it too.
 * - It stops when the tab is hidden, after 2 minutes without a click or key press, and when no component that
 *   plays sound is on screen, so it doesn't drain a laptop or stop the computer sleeping.
 * - The first sound after it starts waits until the speakers have had a second to wake.
 *
 * Chrome shows its "playing audio" icon on the tab while it runs. Settings → Sound can switch it off.
 */

/** The tone: below hearing, and quiet. 1% was enough for a monitor that ignored near-silence. */
export const KEEP_AWAKE_HZ = 10
export const KEEP_AWAKE_LEVEL = 0.01
/** How long speakers take to wake once sound starts (0.5–1 s on HDMI). */
export const WAKE_MS = 1000
/** Stop after this long without a click or key press. */
export const IDLE_MS = 2 * 60 * 1000
/** Components come and go between lesson steps; wait this long before deciding none is left. */
const RELEASE_MS = 1500

type Ctx = AudioContext

let ctx: Ctx | null = null
let running = false
let startedAt = 0
let users = 0
let enabled = true
let lastInput = 0
let idleTimer: ReturnType<typeof setTimeout> | undefined
let releaseTimer: ReturnType<typeof setTimeout> | undefined
let listening = false

/** For tests: the current state. */
export function keepAwakeState() {
  return { running, users, enabled, hasContext: ctx !== null }
}

function now() {
  return typeof performance !== 'undefined' ? performance.now() : Date.now()
}

function createContext(): Ctx | null {
  const AC = (globalThis as { AudioContext?: typeof AudioContext, webkitAudioContext?: typeof AudioContext }).AudioContext
    ?? (globalThis as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
  if (!AC) return null
  try {
    const c = new AC()
    const osc = c.createOscillator()
    osc.frequency.value = KEEP_AWAKE_HZ
    const gain = c.createGain()
    gain.gain.value = KEEP_AWAKE_LEVEL
    osc.connect(gain).connect(c.destination)
    osc.start()
    return c
  }
  catch {
    return null
  }
}

function start() {
  if (!enabled || users === 0) return
  if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return
  ctx ??= createContext()
  if (!ctx) return
  if (!running) {
    running = true
    startedAt = now()
  }
  // Also retried on later input: on phones only the end of a tap lets audio start, not its beginning.
  if (ctx.state !== 'running') void ctx.resume().catch(() => {})
}

function stop() {
  clearTimeout(idleTimer)
  if (!running) return
  running = false
  void ctx?.suspend().catch(() => {})
}

function armIdle() {
  clearTimeout(idleTimer)
  idleTimer = setTimeout(stop, IDLE_MS)
}

function onInput() {
  lastInput = now()
  if (users === 0 || !enabled) return
  start()
  if (running) armIdle()
}

function onVisibility() {
  if (document.visibilityState === 'hidden') stop()
  // Coming back to the tab counts as using it, if it was in use recently (the browser allows the resume).
  else if (ctx && now() - lastInput < IDLE_MS) onInput()
}

function listen() {
  if (listening || typeof window === 'undefined') return
  listening = true
  // Capture, so a game that stops a key event still counts as activity.
  for (const type of ['pointerdown', 'pointerup', 'keydown'] as const) {
    window.addEventListener(type, onInput, { capture: true, passive: true })
  }
  document.addEventListener('visibilitychange', onVisibility)
}

/** A component that plays sound is on screen (useAudio calls this). Returns the release function. */
export function holdKeepAwake(): () => void {
  listen()
  clearTimeout(releaseTimer)
  users += 1
  let released = false
  return () => {
    if (released) return
    released = true
    users = Math.max(0, users - 1)
    if (users === 0) {
      clearTimeout(releaseTimer)
      releaseTimer = setTimeout(() => users === 0 && stop(), RELEASE_MS)
    }
  }
}

/** Settings → Sound → Keep speakers awake. */
export function setKeepAwakeEnabled(on: boolean) {
  enabled = on
  if (!on) stop()
}

/**
 * Resolves when a sound can start without its beginning being lost: at once if the tone is off or has been
 * running for a second, otherwise when it has. Called just before each sound; only the first after a start waits.
 */
export function keepAwakeReady(): Promise<void> {
  if (!running) return Promise.resolve()
  const wait = WAKE_MS - (now() - startedAt)
  return wait > 0 ? new Promise(resolve => setTimeout(resolve, wait)) : Promise.resolve()
}

/** For tests: forget everything. */
export function resetKeepAwake() {
  clearTimeout(idleTimer)
  clearTimeout(releaseTimer)
  void ctx?.close().catch(() => {})
  ctx = null
  running = false
  startedAt = 0
  users = 0
  enabled = true
  lastInput = 0
}
