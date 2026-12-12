import { defineStore } from 'pinia'
import type { GameId } from '#shared/types/progress'
import type { KeyboardLayout } from '~/utils/keyLayouts'
import { debounce, loadStored, saveStored } from '~/utils/storage'

export type MotionSetting = 'system' | 'reduce' | 'full'
/** Colour theme: 'system' follows the device (light or dark). */
export type ThemeSetting = 'system' | 'light' | 'dark'

export type GameOptionValue = string | number | boolean
/** Each freestyle game's last-used options, so it opens the way it was left. */
export type GameOptions = Partial<Record<GameId, Record<string, GameOptionValue>>>

export interface Settings {
  showRomanisation: boolean
  /** Name of the chosen Thai device voice, or null for the first one available. */
  voiceName: string | null
  /** Speech rate for device voices, 0.5–1.2. */
  speechRate: number
  motion: MotionSetting
  theme: ThemeSetting
  /** Play an inaudible tone while sound pages are open, so speakers that sleep don't clip the next sound. */
  keepSpeakersAwake: boolean
  /** Switch off to skip the Listening Quiz in lessons. */
  listeningQuiz: boolean
  gameOptions: GameOptions
  /** The learner's physical keyboard, for key names ("press D"). 'auto' asks the browser where it can. */
  keyboardLayout: KeyboardLayout
  /** Add to Home Screen was dismissed on the home page (Stage 5.4); Settings still offers it. */
  installDismissed: boolean
  /** Usage statistics (Umami, Stage 5.5): on by default; off stops them at once and the script never loads. */
  usageStats: boolean
  /**
   * Single-key shortcuts in lessons and games (Enter, 1–4, R, ← →, ?). On by default; WCAG 2.1.4 asks that
   * they can be turned off, for speech input and anyone who presses keys by accident.
   */
  keyboardShortcuts: boolean
  /** One-time tips already shown (e.g. 'device-keyboard'), which then shrink to a ? button. */
  seenTips: string[]
  updatedAt: number
  /** Epoch ms of the last change to a personal setting: which copy wins when a progress file is loaded. */
  personalUpdatedAt: number
}

/**
 * Settings that belong to the device, not the learner: they suit this device's speakers, voices and keyboard,
 * so they stay here and are left out of the progress file. Everything else is personal and travels with it.
 */
export const DEVICE_SETTINGS = ['voiceName', 'speechRate', 'keepSpeakersAwake', 'keyboardLayout', 'installDismissed', 'usageStats'] as const
type DeviceSetting = (typeof DEVICE_SETTINGS)[number]

/** The settings saved in the progress file. */
export type PersonalSettings = Omit<Settings, DeviceSetting | 'updatedAt'>

export function personalSettings(settings: Settings): PersonalSettings {
  const { voiceName: _v, speechRate: _r, keepSpeakersAwake: _k, keyboardLayout: _l, installDismissed: _i, usageStats: _s, updatedAt: _u, ...personal } = settings
  return personal
}

const VERSION = 1

export const defaultSettings = (): Settings => ({
  showRomanisation: true,
  voiceName: null,
  speechRate: 0.8,
  motion: 'system',
  theme: 'system',
  keepSpeakersAwake: true,
  listeningQuiz: true,
  gameOptions: {},
  keyboardLayout: 'auto',
  installDismissed: false,
  usageStats: true,
  keyboardShortcuts: true,
  seenTips: [],
  updatedAt: 0,
  personalUpdatedAt: 0,
})

export const useSettingsStore = defineStore('settings', () => {
  const settings = ref<Settings>(defaultSettings())
  const loaded = ref(false)

  /** Called once in the browser after hydration (plugins/persist.client.ts). */
  function load() {
    const stored = loadStored<Partial<Settings>>('settings', VERSION)
    if (stored) settings.value = { ...defaultSettings(), ...stored }
    loaded.value = true
  }

  const save = debounce(() => saveStored('settings', VERSION, settings.value), 300)

  function update(patch: Partial<Omit<Settings, 'updatedAt' | 'personalUpdatedAt'>>) {
    const now = Date.now()
    const personal = Object.keys(patch).some(k => !(DEVICE_SETTINGS as readonly string[]).includes(k))
    settings.value = { ...settings.value, ...patch, updatedAt: now, ...(personal ? { personalUpdatedAt: now } : {}) }
    save()
  }

  /** Puts in settings combined with a progress file, or back as they were (Undo). Saved at once. */
  function replace(next: Settings) {
    settings.value = next
    save()
    save.flush()
  }

  function setGameOption(game: GameId, key: string, value: GameOptionValue) {
    const current = settings.value.gameOptions[game] ?? {}
    update({ gameOptions: { ...settings.value.gameOptions, [game]: { ...current, [key]: value } } })
  }

  function markTipSeen(id: string) {
    if (!settings.value.seenTips.includes(id)) update({ seenTips: [...settings.value.seenTips, id] })
  }

  function reset() {
    settings.value = { ...defaultSettings(), updatedAt: Date.now() }
    save()
  }

  return { settings, loaded, load, update, replace, setGameOption, reset, markTipSeen, flush: save.flush }
})
