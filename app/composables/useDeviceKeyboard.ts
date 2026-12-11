import type { Ref } from 'vue'

/** The hidden input always holds one invisible character, so a phone's ⌫ has something to delete. */
export const KEEP = '​'
const THAI_OR_SPACE = /^[฀-๿ ]$/u

export interface DeviceKeyboardOptions {
  /** The hidden input the phone's own keyboard types into. */
  input: Ref<HTMLInputElement | null>
  type: (char: string) => void
  backspace: () => void
}

/**
 * Typing with a phone's own Thai keyboard. Phone keyboards and input methods send text through `input` events
 * instead of usable key codes. A web page can't choose the phone's keyboard language, so Latin letters mean the
 * Thai keyboard isn't selected: they're ignored (not marked wrong) and the tip is shown again. The tip is shown
 * in full the first time, then shrinks to a ? button.
 */
export function useDeviceKeyboard(o: DeviceKeyboardOptions) {
  const settings = useSettingsStore()
  /** The phone's keyboard is open (the hidden input has focus). */
  const active = ref(false)
  const latinTyped = ref(false)
  const tipWasSeen = computed(() => settings.settings.seenTips.includes('device-keyboard'))
  const tipOpen = ref(false)
  const showTip = computed(() => latinTyped.value || tipOpen.value || (active.value && !tipWasSeen.value))

  function open() {
    if (o.input.value) o.input.value.value = KEEP
    o.input.value?.focus()
  }

  function onBlur() {
    if (active.value) settings.markTipSeen('device-keyboard')
    active.value = false
  }

  function onInput(e: Event) {
    const el = e.target as HTMLInputElement
    // Empty: the invisible character was deleted, so ⌫ was pressed.
    if (el.value === '') o.backspace()
    for (const char of el.value) {
      if (char === KEEP) continue
      if (THAI_OR_SPACE.test(char)) {
        latinTyped.value = false
        o.type(char)
      }
      else {
        latinTyped.value = true
      }
    }
    el.value = KEEP
  }

  return { active, latinTyped, tipWasSeen, tipOpen, showTip, open, onBlur, onInput }
}
