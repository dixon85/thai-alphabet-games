<script setup lang="ts">
import { countLessonsDone } from '#content/curriculum'
import type { SaveOutcome } from '~/composables/useProgressFile'
import type { ParseResult } from '~/utils/progressFile'
import { summarize } from '~/utils/progressFile'
import { timeAgo } from '~/utils/relativeTime'

// Settings → Progress file: when it was last saved, Save, Send to myself, Load, and the backup file
// (Functional tab → Progress file). Loading shows what the file holds first, then combines it with this
// browser's progress, with Undo straight afterwards.
const { t, localeProperties } = useI18n()
const file = useProgressFile()
const progress = useProgressStore()

const locale = computed(() => localeProperties.value.language ?? 'en')
const date = (ms: number) => new Intl.DateTimeFormat(locale.value, { dateStyle: 'long' }).format(ms)

const lastSaved = computed(() => {
  const at = file.meta.value.lastSavedAt
  return at === null ? t('progressFile.neverSaved') : t('progressFile.lastSaved', { when: timeAgo(at, Date.now(), locale.value, t('progressFile.justNow')) })
})

// Saving
const busy = ref(false)
const outcome = ref<SaveOutcome | null>(null)
async function run(action: () => Promise<SaveOutcome>) {
  busy.value = true
  try {
    outcome.value = await action()
  }
  finally {
    busy.value = false
  }
}
const saveStatus = computed(() => {
  const o = outcome.value
  if (!o) return ''
  if (o.kind === 'download') return t('progressFile.downloaded', { name: o.name })
  if (o.kind === 'backup') return t('progressFile.backedUp', { name: o.name })
  if (o.kind === 'shared') return t('progressFile.shared')
  if (o.kind === 'failed') return t('progressFile.failed')
  return ''
})
const saveLabel = computed(() => {
  if (!file.backupOn.value) return t('progressFile.save')
  return file.meta.value.backupName ? t('progressFile.updateBackup') : t('progressFile.chooseBackup')
})

// A file from a newer version: get that version (the page reloads once it's in).
const updating = ref<'idle' | 'checking' | 'latest' | 'offline' | 'later'>('idle')
async function getNewest() {
  updating.value = 'checking'
  const result = await updateApp()
  if (result !== 'updating') updating.value = result
}

// Loading
const input = useTemplateRef<HTMLInputElement>('input')
const read = ref<ParseResult | null>(null)
const loaded = ref<number | null>(null)
async function onFile(event: Event) {
  const chosen = (event.target as HTMLInputElement).files?.[0]
  if (!chosen) return
  loaded.value = null
  read.value = await file.read(chosen)
  // The same file can be chosen again after Cancel.
  if (input.value) input.value.value = ''
}
const preview = computed(() => (read.value?.ok ? { ...summarize(read.value.file.progress), savedAt: read.value.file.savedAt } : null))
function load() {
  if (!read.value?.ok) return
  file.apply(read.value)
  read.value = null
  loaded.value = countLessonsDone(progress.data.lessons)
}
function undo() {
  file.undo()
  loaded.value = null
}
onBeforeUnmount(() => file.clearUndo())
</script>

<template>
  <fieldset id="progress-file" class="progress-file">
    <legend>{{ t('progressFile.heading') }}</legend>
    <p>{{ t('progressFile.explain') }}</p>
    <p class="hint">{{ lastSaved }}</p>

    <div class="progress-file__actions">
      <button type="button" class="btn btn--primary" :disabled="busy" @click="run(file.save)">{{ saveLabel }}</button>
      <button v-if="file.env.value.share" type="button" class="btn" :disabled="busy" @click="run(file.send)">{{ t('progressFile.send') }}</button>
      <button type="button" class="btn" @click="input?.click()">{{ t('progressFile.load') }}</button>
      <input ref="input" class="progress-file__input" type="file" accept=".json,application/json" :aria-label="t('progressFile.load')" tabindex="-1" @change="onFile">
    </div>
    <p role="status" class="progress-file__status">{{ saveStatus }}</p>

    <div v-if="preview" class="progress-file__panel" role="region" :aria-label="t('progressFile.previewLabel')">
      <p><strong>{{ t('progressFile.preview.saved', { date: date(preview.savedAt) }) }}</strong></p>
      <ul>
        <li>{{ t('progressFile.preview.file', { lessons: preview.lessons, sets: preview.sets }) }}</li>
        <li>{{ t('progressFile.preview.browser', { lessons: file.browserSummary.value.lessons, sets: file.browserSummary.value.sets }) }}</li>
      </ul>
      <p>{{ t('progressFile.preview.combine') }}</p>
      <p class="progress-file__actions">
        <button type="button" class="btn btn--primary" @click="load">{{ t('progressFile.preview.load') }}</button>
        <button type="button" class="btn" @click="read = null">{{ t('progressFile.preview.cancel') }}</button>
      </p>
    </div>
    <div v-else-if="read && !read.ok" class="progress-file__panel progress-file__panel--error" role="alert">
      <p>{{ t(`progressFile.refused.${read.reason}`) }}</p>
      <p v-if="read.reason === 'newer'">
        <button type="button" class="btn btn--small" :disabled="updating === 'checking'" @click="getNewest">{{ t('progressFile.getNewest') }}</button>
        <span v-if="updating === 'latest' || updating === 'offline' || updating === 'later'" role="status"> {{ t(`progressFile.update.${updating}`) }}</span>
      </p>
    </div>
    <div v-if="loaded !== null" class="progress-file__panel" role="status">
      <p>{{ t('progressFile.loaded', { lessons: loaded }) }}</p>
      <p v-if="file.canUndo.value"><button type="button" class="btn btn--small" @click="undo">{{ t('progressFile.undo') }}</button></p>
    </div>

    <template v-if="file.env.value.backup">
      <label class="check">
        <input id="backup-file" type="checkbox" :checked="file.meta.value.backupEnabled" aria-describedby="backup-file-hint" @change="file.setBackupEnabled(($event.target as HTMLInputElement).checked)">
        {{ t('progressFile.backupSetting') }}
      </label>
      <p id="backup-file-hint" class="hint">
        {{ file.meta.value.backupName ? t('progressFile.backupFile', { name: file.meta.value.backupName }) : t('progressFile.backupHint') }}
      </p>
      <p v-if="file.meta.value.backupEnabled && file.meta.value.backupName">
        <button type="button" class="btn btn--small" :disabled="busy" @click="run(file.changeBackupFile)">{{ t('progressFile.changeFile') }}</button>
      </p>
    </template>
  </fieldset>
</template>

<style scoped lang="scss">
.progress-file {
  > p {
    margin: 0;
  }

  &__actions {
    display: flex;
    flex-wrap: wrap;
    gap: $space-2 $space-3;
    margin: 0;
  }

  // Opened by the Load button, which has the visible label.
  &__input {
    @include visually-hidden;
  }

  &__status:empty {
    display: none;
  }

  &__panel {
    display: grid;
    gap: $space-2;
    margin: 0;
    padding: $space-3 $space-4;
    border-left: 4px solid var(--accent);
    background: var(--bg);
    border-radius: $radius-control;

    p,
    ul {
      margin: 0;
    }

    &--error {
      border-left-color: var(--bad);
    }
  }
}
</style>
