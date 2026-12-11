import { emptyProgress, type ProgressData } from '~/stores/progress'
import { personalSettings, type Settings } from '~/stores/settings'
import { backupPermission, backupSupported, chooseBackupFile, forgetHandle, storedHandle, writeBackup } from '~/utils/backupFile'
import { isSafariTab } from '~/utils/platform'
import {
  buildProgressFile, hasUnsavedProgress, mergePersonalSettings, mergeProgress, parseProgressFile, progressFileName,
  serializeProgressFile, summarize, type ParseResult, type ProgressSummary,
} from '~/utils/progressFile'
import { loadStored, saveStored } from '~/utils/storage'

/**
 * About saving on this device, kept apart from the progress (tag:v1:file): it describes this browser, so it
 * never goes in the progress file.
 */
export interface FileMeta {
  /** Epoch ms of the last save (download, share or backup file); null = never. */
  lastSavedAt: number | null
  /** Epoch ms of this visit and of the one before it (the Safari "been away" card). */
  lastVisitAt: number | null
  previousVisitAt: number | null
  /** Settings → "Keep my backup file up to date" (Chrome and Edge on computers). */
  backupEnabled: boolean
  /** The backup file's name, to show in Settings; null = none chosen yet. */
  backupName: string | null
}

const META_KEY = 'file'
const META_VERSION = 1
const DAY = 24 * 60 * 60 * 1000
/** Safari deletes after 7 days away, so the "been away" card shows from day 4. */
export const SAFARI_AWAY_DAYS = 4

const emptyMeta = (): FileMeta => ({ lastSavedAt: null, lastVisitAt: null, previousVisitAt: null, backupEnabled: true, backupName: null })

const meta = ref<FileMeta>(emptyMeta())
const metaLoaded = ref(false)
const env = ref({ backup: false, share: false, safari: false })
let undoState: { progress: ProgressData, settings: Settings } | null = null
const canUndo = ref(false)

const jsonCopy = <T>(value: T): T => JSON.parse(JSON.stringify(value)) as T

function saveMeta() {
  saveStored(META_KEY, META_VERSION, meta.value)
}

/** Called once in the browser after the stores load (plugins/persist.client.ts): records this visit. */
/** This visit and the one before (epoch ms), for the return-visit statistic (plugins/stats.client.ts). */
export function visitTimes(): { previousVisitAt: number | null, lastVisitAt: number | null } {
  return { previousVisitAt: meta.value.previousVisitAt, lastVisitAt: meta.value.lastVisitAt }
}

export function initProgressFile(now = Date.now()) {
  const stored = loadStored<Partial<FileMeta>>(META_KEY, META_VERSION)
  meta.value = { ...emptyMeta(), ...stored, previousVisitAt: stored?.lastVisitAt ?? null, lastVisitAt: now }
  saveMeta()
  const probe = new File(['{}'], 'probe.json', { type: 'application/json' })
  env.value = {
    backup: backupSupported(),
    share: typeof navigator.canShare === 'function' && navigator.canShare({ files: [probe] }),
    safari: isSafariTab(navigator.userAgent, navigator.maxTouchPoints, (navigator as { standalone?: boolean }).standalone === true || matchMedia('(display-mode: standalone)').matches),
  }
  metaLoaded.value = true
}

/** Asks the browser to keep this site's storage (Chrome decides quietly; Firefox may ask). Best effort. */
function askToPersist() {
  try {
    void navigator.storage?.persist?.()
  }
  catch { /* not supported */ }
}

export type SaveOutcome =
  | { kind: 'backup', name: string }
  | { kind: 'download', name: string }
  | { kind: 'shared' }
  | { kind: 'cancelled' }
  | { kind: 'failed' }

/**
 * Saving, loading and reminding (Functional tab → Progress file). One shared state for the whole app, so the
 * save card, Settings and the home page always agree on when progress was last saved.
 */
export function useProgressFile() {
  const progress = useProgressStore()
  const settings = useSettingsStore()
  const config = useRuntimeConfig()
  const { t } = useI18n()

  const unsaved = computed(() => metaLoaded.value && progress.loaded && hasUnsavedProgress(progress.data, meta.value.lastSavedAt))
  const backupOn = computed(() => env.value.backup && meta.value.backupEnabled)
  const daysAway = computed(() => meta.value.previousVisitAt === null ? 0 : Math.floor(((meta.value.lastVisitAt ?? 0) - meta.value.previousVisitAt) / DAY))
  /** Safari's "may soon clear it" card is due: back after SAFARI_AWAY_DAYS or more with unsaved progress. */
  const safariAwayDue = computed(() => env.value.safari && unsaved.value && daysAway.value >= SAFARI_AWAY_DAYS)

  function fileText(now: Date): string {
    return serializeProgressFile(buildProgressFile(progress.data, personalSettings(settings.settings), config.public.appVersion as string, now))
  }

  function markSaved(now: Date, backupName?: string) {
    meta.value = { ...meta.value, lastSavedAt: now.getTime(), ...(backupName ? { backupName } : {}) }
    saveMeta()
    askToPersist()
  }

  function download(now: Date): SaveOutcome {
    const name = progressFileName(now)
    const url = URL.createObjectURL(new Blob([fileText(now)], { type: 'application/json' }))
    const a = document.createElement('a')
    a.href = url
    a.download = name
    document.body.append(a)
    a.click()
    a.remove()
    setTimeout(() => URL.revokeObjectURL(url), 10_000)
    markSaved(now)
    return { kind: 'download', name }
  }

  /** Writes the backup file, choosing it first if there isn't one yet. Must run from a click. */
  async function saveToBackup(now: Date, change = false): Promise<SaveOutcome> {
    let handle = change ? null : await storedHandle()
    if (handle && await backupPermission(handle, true) !== 'granted') handle = null
    if (!handle) handle = await chooseBackupFile(t('progressFile.fileType'))
    if (!handle) return { kind: 'cancelled' }
    if (!await writeBackup(handle, fileText(now))) {
      // Moved or deleted since it was chosen: forget it, so the next save asks again.
      await forgetHandle()
      meta.value = { ...meta.value, backupName: null }
      saveMeta()
      return { kind: 'failed' }
    }
    markSaved(now, handle.name)
    return { kind: 'backup', name: handle.name }
  }

  /** The main Save button: the backup file where there is one, otherwise a download. */
  async function save(): Promise<SaveOutcome> {
    const now = new Date()
    return backupOn.value ? saveToBackup(now) : download(now)
  }

  /** Settings → Change file. */
  async function changeBackupFile(): Promise<SaveOutcome> {
    return saveToBackup(new Date(), true)
  }

  /**
   * At the end of a set: overwrites the backup file without asking, when the learner has one and the browser
   * still allows it. 'needsPermission' = Chrome wants to ask again (after a restart): the save card asks.
   */
  async function autoBackup(): Promise<'written' | 'needsPermission' | 'none'> {
    if (!backupOn.value || !unsaved.value) return 'none'
    const handle = await storedHandle()
    if (!handle) return 'none'
    const state = await backupPermission(handle)
    if (state === 'prompt') return 'needsPermission'
    if (state !== 'granted') return 'none'
    const now = new Date()
    if (!await writeBackup(handle, fileText(now))) return 'none'
    markSaved(now, handle.name)
    return 'written'
  }

  /** Send to myself: the share menu with the file attached (email, messages, cloud storage). */
  async function send(): Promise<SaveOutcome> {
    const now = new Date()
    if (!env.value.share) return download(now)
    const file = new File([fileText(now)], progressFileName(now), { type: 'application/json' })
    try {
      await navigator.share({ files: [file], title: t('progressFile.shareTitle') })
      markSaved(now)
      return { kind: 'shared' }
    }
    catch (error) {
      return (error as { name?: string }).name === 'AbortError' ? { kind: 'cancelled' } : { kind: 'failed' }
    }
  }

  function setBackupEnabled(on: boolean) {
    meta.value = { ...meta.value, backupEnabled: on }
    saveMeta()
  }

  /** Reads a chosen file and says what's in it; nothing changes until `apply`. */
  async function read(file: File): Promise<ParseResult> {
    try {
      return parseProgressFile(await file.text())
    }
    catch {
      return { ok: false, reason: 'damaged' }
    }
  }

  /** Combines a read file with the browser's progress. Undo restores what was there before. */
  function apply(parsed: Extract<ParseResult, { ok: true }>) {
    // A JSON copy, not structuredClone: once anything has changed during the visit, the stores hold Vue's
    // tracked objects inside plain ones, which structuredClone can't copy (it threw, and Load did nothing).
    // Both stores are saved as JSON, so a JSON copy is always exact.
    undoState = { progress: jsonCopy(progress.data), settings: jsonCopy(settings.settings) }
    progress.replace(mergeProgress(progress.data, parsed.file.progress))
    const personal = mergePersonalSettings(personalSettings(settings.settings), parsed.file.settings)
    settings.replace({ ...settings.settings, ...personal })
    canUndo.value = true
  }

  function undo() {
    if (!undoState) return
    progress.replace(undoState.progress)
    settings.replace(undoState.settings)
    undoState = null
    canUndo.value = false
  }

  /** Forgets the Undo once the learner moves on (leaving the page). */
  function clearUndo() {
    undoState = null
    canUndo.value = false
  }

  const browserSummary = computed<ProgressSummary>(() => summarize(progress.loaded ? progress.data : emptyProgress()))

  return {
    meta: readonly(meta), metaLoaded: readonly(metaLoaded), env: readonly(env), unsaved, backupOn, daysAway, safariAwayDue, canUndo: readonly(canUndo), browserSummary,
    save, send, autoBackup, changeBackupFile, setBackupEnabled, read, apply, undo, clearUndo,
  }
}
