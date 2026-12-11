import 'fake-indexeddb/auto'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { backupPermission, backupSupported, chooseBackupFile, forgetHandle, storedHandle, writeBackup, type BackupHandle } from '~/utils/backupFile'
import { BACKUP_FILE_NAME } from '~/utils/progressFile'

// Stage 6.1: the backup file's plumbing (File System Access API, handle kept in IndexedDB), with a stand-in
// for the browser's picker and file. IndexedDB is fake-indexeddb, which can store any copyable object.

afterEach(async () => {
  await forgetHandle()
  vi.unstubAllGlobals()
})

/** A stand-in file handle: records what's written, and can refuse. */
function fakeHandle(o: { permission?: 'granted' | 'denied' | 'prompt', afterRequest?: 'granted' | 'denied', fail?: boolean } = {}) {
  const written: string[] = []
  const handle = {
    name: BACKUP_FILE_NAME,
    queryPermission: async () => o.permission ?? 'granted',
    requestPermission: async () => o.afterRequest ?? 'granted',
    createWritable: async () => {
      if (o.fail) throw new Error('moved')
      return { write: async (text: string) => void written.push(text), close: async () => {} }
    },
  }
  return { handle: handle as unknown as BackupHandle, written }
}

describe('backupSupported', () => {
  it('needs the save picker in a secure page', () => {
    vi.stubGlobal('window', { isSecureContext: true, showSaveFilePicker: () => {} })
    expect(backupSupported()).toBe(true)
    vi.stubGlobal('window', { isSecureContext: false, showSaveFilePicker: () => {} })
    expect(backupSupported()).toBe(false)
    vi.stubGlobal('window', { isSecureContext: true })
    expect(backupSupported()).toBe(false)
  })
})

describe('choosing the file', () => {
  it('asks for a place with the backup\'s name and keeps the choice for next time', async () => {
    const chosen = { name: BACKUP_FILE_NAME, kind: 'file' }
    const picker = vi.fn(async () => chosen)
    vi.stubGlobal('window', { showSaveFilePicker: picker })
    expect(await storedHandle()).toBeNull()
    expect(await chooseBackupFile('Progress file')).toBe(chosen)
    expect(picker).toHaveBeenCalledWith({ suggestedName: BACKUP_FILE_NAME, types: [{ description: 'Progress file', accept: { 'application/json': ['.json'] } }] })
    expect(await storedHandle()).toEqual(chosen)
    await forgetHandle()
    expect(await storedHandle()).toBeNull()
  })

  it('gives nothing when cancelled or when there is no picker', async () => {
    vi.stubGlobal('window', { showSaveFilePicker: async () => { throw new DOMException('cancelled', 'AbortError') } })
    expect(await chooseBackupFile('Progress file')).toBeNull()
    vi.stubGlobal('window', {})
    expect(await chooseBackupFile('Progress file')).toBeNull()
  })

  it('reads nothing when IndexedDB is unavailable', async () => {
    vi.stubGlobal('indexedDB', { open: () => { throw new Error('blocked') } })
    expect(await storedHandle()).toBeNull()
    await expect(forgetHandle()).resolves.toBeUndefined()
  })
})

describe('permission and writing', () => {
  it('asks again only when told to, after a browser restart', async () => {
    expect(await backupPermission(fakeHandle().handle)).toBe('granted')
    expect(await backupPermission(fakeHandle({ permission: 'prompt' }).handle)).toBe('prompt')
    expect(await backupPermission(fakeHandle({ permission: 'prompt', afterRequest: 'granted' }).handle, true)).toBe('granted')
    expect(await backupPermission(fakeHandle({ permission: 'denied' }).handle, true)).toBe('denied')
    // Older handles without the permission methods count as allowed; a failure, as refused.
    expect(await backupPermission({} as BackupHandle)).toBe('granted')
    expect(await backupPermission({ queryPermission: async () => 'prompt' } as unknown as BackupHandle, true)).toBe('denied')
    expect(await backupPermission({ queryPermission: async () => { throw new Error('gone') } } as unknown as BackupHandle)).toBe('denied')
  })

  it('overwrites the file, and says when it can\'t', async () => {
    const ok = fakeHandle()
    expect(await writeBackup(ok.handle, '{"a":1}')).toBe(true)
    expect(ok.written).toEqual(['{"a":1}'])
    expect(await writeBackup(fakeHandle({ fail: true }).handle, 'x')).toBe(false)
  })
})
