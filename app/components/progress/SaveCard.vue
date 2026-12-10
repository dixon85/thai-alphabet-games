<script setup lang="ts">
import { SAFARI_AWAY_DAYS, type SaveOutcome } from '~/composables/useProgressFile'
import { timeAgo } from '~/utils/relativeTime'

// The save reminder: a calm card in the page, never a pop-up (Functional tab → Progress file).
// - 'unit': the end of a set or concept unit. Shown only when there is progress the last file doesn't have.
//   Where the learner keeps a backup file (Chrome and Edge on computers) it is updated without asking, and the
//   card just says so; if Chrome wants permission again after a restart, the card asks for it once.
// - 'safariFirst': Safari on iPhone and iPad, after the first lesson: explains the 7-day rule early.
// - 'safariAway': Safari again, back after 4 or more days with unsaved progress.
const props = defineProps<{ reason: 'unit' | 'safariFirst' | 'safariAway' }>()

const { t, localeProperties } = useI18n()
const localePath = useLocalePath()
const file = useProgressFile()

const backup = ref<'idle' | 'written' | 'needsPermission'>('idle')
const outcome = ref<SaveOutcome | null>(null)
const busy = ref(false)
const checked = ref(props.reason !== 'unit')
const titleId = useId()

onMounted(async () => {
  if (props.reason !== 'unit') return
  const result = await file.autoBackup()
  backup.value = result === 'none' ? 'idle' : result
  checked.value = true
})

const show = computed(() => {
  if (!file.metaLoaded.value || !checked.value) return false
  if (outcome.value || backup.value === 'written') return true
  if (props.reason === 'safariFirst') return file.env.value.safari
  if (props.reason === 'safariAway') return file.env.value.safari && file.unsaved.value && file.daysAway.value >= SAFARI_AWAY_DAYS
  return file.unsaved.value
})

const lastSaved = computed(() => {
  const at = file.meta.value.lastSavedAt
  return at === null ? t('progressFile.neverSaved') : t('progressFile.lastSaved', { when: timeAgo(at, Date.now(), localeProperties.value.language ?? 'en', t('progressFile.justNow')) })
})

const heading = computed(() => {
  if (backup.value === 'written') return t('progressFile.card.backedUpHeading')
  return t(`progressFile.card.${props.reason}Heading`)
})
const body = computed(() => {
  if (props.reason === 'safariAway') return t('progressFile.card.safariAwayBody', { days: file.daysAway.value })
  if (props.reason === 'safariFirst') return t('progressFile.card.safariFirstBody')
  if (backup.value === 'needsPermission') return t('progressFile.card.permissionBody', { name: file.meta.value.backupName ?? '' })
  return t('progressFile.card.unitBody')
})

const saveLabel = computed(() => {
  if (!file.backupOn.value) return t('progressFile.save')
  return file.meta.value.backupName ? t('progressFile.updateBackup') : t('progressFile.chooseBackup')
})

async function run(action: () => Promise<SaveOutcome>) {
  busy.value = true
  try {
    outcome.value = await action()
    if (outcome.value.kind === 'backup') backup.value = 'written'
  }
  finally {
    busy.value = false
  }
}

const status = computed(() => {
  const o = outcome.value
  if (!o) return ''
  if (o.kind === 'download') return t('progressFile.downloaded', { name: o.name })
  if (o.kind === 'backup') return t('progressFile.backedUp', { name: o.name })
  if (o.kind === 'shared') return t('progressFile.shared')
  if (o.kind === 'failed') return t('progressFile.failed')
  return ''
})
const done = computed(() => backup.value === 'written' || outcome.value?.kind === 'download' || outcome.value?.kind === 'shared')
</script>

<template>
  <section v-if="show" class="save-card" :class="{ 'save-card--done': done }" :aria-labelledby="titleId">
    <h2 :id="titleId" class="save-card__title">
      <span aria-hidden="true">{{ done ? '✓' : '💾' }}</span> {{ done ? t('progressFile.card.doneHeading') : heading }}
    </h2>
    <p v-if="backup === 'written' && !outcome" class="save-card__body">{{ t('progressFile.backedUp', { name: file.meta.value.backupName ?? '' }) }}</p>
    <template v-else-if="!done">
      <p class="save-card__body">{{ body }}</p>
      <p class="save-card__last">{{ lastSaved }}</p>
    </template>
    <p class="save-card__actions">
      <button v-if="!done" type="button" class="btn btn--primary" :disabled="busy" @click="run(file.save)">{{ saveLabel }}</button>
      <button v-if="file.env.value.share" type="button" class="btn" :disabled="busy" @click="run(file.send)">{{ t('progressFile.send') }}</button>
      <!-- Safari on iPhone and iPad: an installed app keeps its data, so the 7-day rule doesn't apply to it. -->
      <InstallButton v-if="reason !== 'unit'" />
      <NuxtLink v-if="!done" :to="`${localePath('/settings')}#progress-file`" class="btn btn--link">{{ t('progressFile.more') }}</NuxtLink>
    </p>
    <p role="status" class="save-card__status">{{ status }}</p>
  </section>
</template>

<style scoped lang="scss">
.save-card {
  @include surface;
  display: grid;
  gap: $space-2;
  padding: $space-4;
  border-left: 4px solid var(--accent);

  &--done {
    border-left-color: var(--good);
  }

  > * {
    margin: 0;
  }

  &__title {
    font-size: $text-lg;
  }

  &__last {
    color: var(--muted);
    font-size: $text-sm;
  }

  &__actions {
    display: flex;
    flex-wrap: wrap;
    gap: $space-2 $space-3;
  }

  &__status:empty {
    display: none;
  }
}
</style>
