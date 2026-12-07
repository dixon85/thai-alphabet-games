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
  /** One-time tips already shown (e.g. 'device-keyboard'), which then shrink to a ? button. */
  seenTips: string[]
  updatedAt: number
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
  seenTips: [],
  updatedAt: 0,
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

  function update(patch: Partial<Omit<Settings, 'updatedAt'>>) {
    settings.value = { ...settings.value, ...patch, updatedAt: Date.now() }
    save()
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

  return { settings, loaded, load, update, setGameOption, reset, markTipSeen, flush: save.flush }
})
