import { keyForChar } from '~/utils/kedmanee'
import { layoutLabel, mapLabel } from '~/utils/keyLayouts'

interface LayoutMap { get: (code: string) => string | undefined }
interface KeyboardApi { getLayoutMap?: () => Promise<LayoutMap> }

let request: Promise<LayoutMap | null> | null = null
/** Asks the browser once per visit. Only Chromium on computers has the Keyboard Map API. */
function browserLayoutMap(): Promise<LayoutMap | null> {
  if (!request) {
    const api = (navigator as Navigator & { keyboard?: KeyboardApi }).keyboard
    request = api?.getLayoutMap ? api.getLayoutMap().catch(() => null) : Promise.resolve(null)
  }
  return request
}

/**
 * Names of keys as printed on the learner's keyboard. "Your keyboard" in Settings picks a layout; on
 * Automatic, the browser's Keyboard Map API is used where it exists, and US/UK names otherwise. The
 * server and the first render always use US/UK names; the learner's own names follow after hydration.
 */
export function useKeyLabels() {
  const settings = useSettingsStore()
  const browserMap = useState<LayoutMap | null>('key-layout-map', () => null)
  onMounted(async () => {
    if (!browserMap.value) browserMap.value = await browserLayoutMap()
  })

  const chosen = computed(() => settings.settings.keyboardLayout)
  /** Where the names come from: the browser, the learner's choice, or the US/UK fallback. */
  const source = computed<'browser' | 'chosen' | 'default'>(() => {
    if (chosen.value !== 'auto') return 'chosen'
    return browserMap.value ? 'browser' : 'default'
  })

  function label(code: string, usLabel: string): string {
    if (code === 'Space') return usLabel
    if (chosen.value !== 'auto') return layoutLabel(chosen.value, code, usLabel)
    if (browserMap.value) return mapLabel(code, browserMap.value.get(code), usLabel)
    return usLabel
  }

  /** The key for a character, e.g. "D" or "Shift + ;". */
  function keyName(char: string): string {
    const k = keyForChar(char)
    if (!k) return ''
    const name = label(k.code, k.label)
    return k.shift ? `Shift + ${name}` : name
  }

  return { label, keyName, source }
}
