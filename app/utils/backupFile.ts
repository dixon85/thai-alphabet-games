// The backup file (Stage 5.3): Chrome and Edge on computers can keep writing one chosen file, so progress is
// copied to the learner's own disk at the end of every set without asking. Uses the File System Access API,
// with the file's handle kept in IndexedDB (localStorage can't hold it). Everything is guarded: any failure
// leaves the app working, with the save card's normal buttons instead.
import { BACKUP_FILE_NAME } from '~/utils/progressFile'

// The parts of the File System Access API used here. TypeScript's DOM types don't include the picker or the
// permission methods yet (they are Chromium-only).
type PermissionState = 'granted' | 'denied' | 'prompt'
interface BackupHandle extends FileSystemFileHandle {
  queryPermission?: (d: { mode: 'readwrite' }) => Promise<PermissionState>
  requestPermission?: (d: { mode: 'readwrite' }) => Promise<PermissionState>
}
interface PickerWindow {
  showSaveFilePicker?: (options: {
    suggestedName: string
    types: { description: string, accept: Record<string, string[]> }[]
  }) => Promise<BackupHandle>
}

/**
 * Chrome and Edge on computers. Android Chrome has no save picker; Safari and Firefox have none at all.
 * Needs a secure context (https or localhost).
 */
export function backupSupported(): boolean {
  return typeof window !== 'undefined' && window.isSecureContext && typeof (window as PickerWindow).showSaveFilePicker === 'function'
}

const DB = 'thai-alphabet'
const STORE = 'handles'
const KEY = 'backup'

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, 1)
    req.onupgradeneeded = () => req.result.createObjectStore(STORE)
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
}

async function inStore<T>(mode: IDBTransactionMode, run: (store: IDBObjectStore) => IDBRequest): Promise<T> {
  const db = await openDb()
  try {
    return await new Promise<T>((resolve, reject) => {
      const req = run(db.transaction(STORE, mode).objectStore(STORE))
      req.onsuccess = () => resolve(req.result as T)
      req.onerror = () => reject(req.error)
    })
  }
  finally {
    db.close()
  }
}

export async function storedHandle(): Promise<BackupHandle | null> {
  try {
    return (await inStore<BackupHandle | undefined>('readonly', s => s.get(KEY))) ?? null
  }
  catch {
    return null
  }
}

async function storeHandle(handle: BackupHandle): Promise<void> {
  await inStore('readwrite', s => s.put(handle, KEY))
}

export async function forgetHandle(): Promise<void> {
  try {
    await inStore('readwrite', s => s.delete(KEY))
  }
  catch { /* nothing stored */ }
}

/**
 * Asks where to keep the backup file. Returns null if the learner cancels. Must run from a click.
 * `description` names the file type in the picker ("Progress file").
 */
export async function chooseBackupFile(description: string): Promise<BackupHandle | null> {
  const picker = (window as PickerWindow).showSaveFilePicker
  if (!picker) return null
  try {
    const handle = await picker.call(window, { suggestedName: BACKUP_FILE_NAME, types: [{ description, accept: { 'application/json': ['.json'] } }] })
    await storeHandle(handle)
    return handle
  }
  catch {
    // AbortError when the learner cancels; anything else also means no file was chosen.
    return null
  }
}

/**
 * Whether the app may write the file now. After a browser restart Chrome asks again ('prompt') unless the
 * learner chose "Allow on every visit". `request` asks for it, which only works from a click.
 */
export async function backupPermission(handle: BackupHandle, request = false): Promise<PermissionState> {
  try {
    const state = await handle.queryPermission?.({ mode: 'readwrite' }) ?? 'granted'
    if (state !== 'prompt' || !request) return state
    return await handle.requestPermission?.({ mode: 'readwrite' }) ?? 'denied'
  }
  catch {
    return 'denied'
  }
}

/** Overwrites the file. False if it couldn't be written (moved, deleted, no permission). */
export async function writeBackup(handle: BackupHandle, text: string): Promise<boolean> {
  try {
    const writable = await handle.createWritable()
    await writable.write(text)
    await writable.close()
    return true
  }
  catch {
    return false
  }
}

export type { BackupHandle }
