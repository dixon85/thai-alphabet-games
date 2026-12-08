import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mountSuspended } from '@nuxt/test-utils/runtime'
import { flushPromises } from '@vue/test-utils'
import ProgressFileSettings from '~/components/progress/ProgressFileSettings.vue'
import SaveCard from '~/components/progress/SaveCard.vue'
import { initProgressFile } from '~/composables/useProgressFile'
import { emptyProgress, useProgressStore } from '~/stores/progress'
import { personalSettings, useSettingsStore } from '~/stores/settings'
import { buildProgressFile, serializeProgressFile } from '~/utils/progressFile'

const T0 = Date.UTC(2026, 11, 1)
const lesson = (at: number) => ({ accuracy: 1, newItemAccuracy: 1, firstAt: at, at })

/** Captures what a Save would download. */
function watchDownloads() {
  const blobs: Blob[] = []
  vi.spyOn(URL, 'createObjectURL').mockImplementation((b) => {
    blobs.push(b as Blob)
    return 'blob:test'
  })
  vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {})
  const clicks = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})
  return { blobs, clicks }
}

function fileWith(lessons: Record<string, ReturnType<typeof lesson>>, theme: 'light' | 'dark' = 'dark') {
  const settings = useSettingsStore()
  const p = { ...emptyProgress(), lessons, updatedAt: T0 + 10 }
  const personal = { ...personalSettings(settings.settings), theme, personalUpdatedAt: Date.now() + 1000 }
  return new File([serializeProgressFile(buildProgressFile(p, personal, '0.1.0', new Date(T0 + 10)))], 'p.json', { type: 'application/json' })
}

beforeEach(() => {
  localStorage.clear()
  useProgressStore().replace({ ...emptyProgress(), lessons: { 'set-1/ko_kai': lesson(T0) }, updatedAt: T0 })
  initProgressFile()
})
afterEach(() => vi.restoreAllMocks())

describe('SaveCard at the end of a set', () => {
  it('stays hidden when there is nothing new to save', async () => {
    useProgressStore().replace(emptyProgress())
    const w = await mountSuspended(SaveCard, { props: { reason: 'unit' } })
    await flushPromises()
    expect(w.find('.save-card').exists()).toBe(false)
  })

  it('offers to save new progress, then says it is saved', async () => {
    const { blobs, clicks } = watchDownloads()
    const w = await mountSuspended(SaveCard, { props: { reason: 'unit' } })
    await flushPromises()
    expect(w.text()).toContain('Keep your progress safe')
    expect(w.text()).toContain('Not saved to a file yet.')
    await w.find('.btn--primary').trigger('click')
    await flushPromises()
    expect(clicks).toHaveBeenCalledOnce()
    expect(JSON.parse(await blobs[0]!.text()).progress.data.lessons).toHaveProperty('set-1/ko_kai')
    expect(w.text()).toContain('Progress saved')
    expect(w.text()).toMatch(/Saved as thai-alphabet-progress-\d{4}-\d{2}-\d{2}\.json/)
  })

  it('shows Safari\'s reminders only in Safari on iPhone and iPad', async () => {
    const w = await mountSuspended(SaveCard, { props: { reason: 'safariFirst' } })
    expect(w.find('.save-card').exists()).toBe(false)
  })
})

describe('Settings → Progress file', () => {
  it('saves a file and shows when', async () => {
    watchDownloads()
    const w = await mountSuspended(ProgressFileSettings)
    expect(w.text()).toContain('Not saved to a file yet.')
    await w.findAll('button').find(b => b.text() === 'Save progress file')!.trigger('click')
    await flushPromises()
    expect(w.text()).toContain('Last saved just now.')
  })

  it('shows what a file holds, combines it, and can undo', async () => {
    const w = await mountSuspended(ProgressFileSettings)
    const input = w.find('input[type="file"]')
    Object.defineProperty(input.element, 'files', { value: [fileWith({ 'set-1/kho_khai': lesson(T0 + 5) })], configurable: true })
    await input.trigger('change')
    await flushPromises()
    expect(w.text()).toContain('Saved on 1 December 2026')
    expect(w.text()).toContain('In the file: lessons done 1 · sets practised 0')
    expect(w.text()).toContain('In this browser: lessons done 1 · sets practised 0')

    await w.findAll('button').find(b => b.text() === 'Load and combine')!.trigger('click')
    const progress = useProgressStore()
    expect(Object.keys(progress.data.lessons).sort()).toEqual(['set-1/kho_khai', 'set-1/ko_kai'])
    expect(useSettingsStore().settings.theme).toBe('dark')
    expect(w.text()).toContain('Lessons done now: 2.')

    await w.findAll('button').find(b => b.text() === 'Undo')!.trigger('click')
    expect(Object.keys(progress.data.lessons)).toEqual(['set-1/ko_kai'])
    expect(useSettingsStore().settings.theme).toBe('system')
  })

  it('refuses a damaged file without changing anything', async () => {
    const w = await mountSuspended(ProgressFileSettings)
    const input = w.find('input[type="file"]')
    Object.defineProperty(input.element, 'files', { value: [new File(['{"oops":'], 'x.json')], configurable: true })
    await input.trigger('change')
    await flushPromises()
    expect(w.find('[role="alert"]').text()).toContain('isn\'t a progress file, or it\'s damaged')
    expect(Object.keys(useProgressStore().data.lessons)).toEqual(['set-1/ko_kai'])
  })
})

describe('settings that travel with the learner', () => {
  it('dates personal changes only, so a device change never wins a merge', () => {
    const settings = useSettingsStore()
    settings.replace({ ...settings.settings, personalUpdatedAt: 0 })
    settings.update({ speechRate: 1 })
    expect(settings.settings.personalUpdatedAt).toBe(0)
    settings.update({ theme: 'light' })
    expect(settings.settings.personalUpdatedAt).toBeGreaterThan(0)
    expect(personalSettings(settings.settings)).not.toHaveProperty('speechRate')
    settings.update({ theme: 'system' })
  })
})

describe('loading after playing', () => {
  it('works after lessons in the same visit, twice, and Undo restores the first state', async () => {
    const progress = useProgressStore()
    // Finishing lessons leaves Vue's tracked objects inside the store's data; the Undo copy must cope.
    progress.completeLesson('set-1/kho_khai', 1, 1)
    progress.completeLesson('set-1/ngo_ngu', 1, 1)
    const before = Object.keys(progress.data.lessons).sort()
    const w = await mountSuspended(ProgressFileSettings)
    const input = w.find('input[type="file"]')
    for (const id of ['set-1/cho_chan', 'set-1/kho_khwai']) {
      Object.defineProperty(input.element, 'files', { value: [fileWith({ [id]: lesson(T0 + 5) })], configurable: true })
      await input.trigger('change')
      await flushPromises()
      await w.findAll('button').find(b => b.text() === 'Load and combine')!.trigger('click')
      expect(progress.data.lessons).toHaveProperty(id)
    }
    await w.findAll('button').find(b => b.text() === 'Undo')!.trigger('click')
    expect(Object.keys(progress.data.lessons)).not.toContain('set-1/kho_khwai')
    expect(Object.keys(progress.data.lessons)).toContain('set-1/cho_chan')
    expect(before.every(id => id in progress.data.lessons)).toBe(true)
  })
})
