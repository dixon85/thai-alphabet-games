<script setup lang="ts">
import type { SaveOutcome } from '~/composables/useProgressFile'

// How to add the app to the home screen in Safari on iPhone and iPad, which has no install prompt (Stage 5.4).
// An app added there keeps its own storage, separate from Safari's, so it starts empty: the how-to offers to
// save a progress file to load in the app.
const open = defineModel<boolean>('open', { required: true })

const { t } = useI18n()
const file = useProgressFile()
const dialog = useTemplateRef<HTMLDialogElement>('dialog')
const titleId = useId()
const outcome = ref<SaveOutcome | null>(null)
const busy = ref(false)

watch(open, (value) => {
  const d = dialog.value
  if (!d) return
  if (value && !d.open) d.showModal()
  if (!value && d.open) d.close()
}, { flush: 'post' })
onMounted(() => {
  if (open.value) dialog.value?.showModal()
})

async function run(action: () => Promise<SaveOutcome>) {
  busy.value = true
  try {
    outcome.value = await action()
  }
  finally {
    busy.value = false
  }
}

const status = computed(() => {
  const o = outcome.value
  if (o?.kind === 'download') return t('progressFile.downloaded', { name: o.name })
  if (o?.kind === 'shared') return t('progressFile.shared')
  if (o?.kind === 'failed') return t('progressFile.failed')
  return ''
})
</script>

<template>
  <dialog ref="dialog" class="howto" :aria-labelledby="titleId" @close="open = false">
    <h2 :id="titleId" class="howto__title">{{ t('install.howTo.heading') }}</h2>
    <ol class="howto__steps">
      <li>{{ t('install.howTo.share') }}</li>
      <li>{{ t('install.howTo.add') }}</li>
      <li>{{ t('install.howTo.confirm') }}</li>
    </ol>
    <h3 class="howto__subtitle">{{ t('install.howTo.progressHeading') }}</h3>
    <p>{{ t('install.howTo.progressBody') }}</p>
    <p class="howto__actions">
      <button type="button" class="btn btn--primary" :disabled="busy" @click="run(file.save)">{{ t('progressFile.save') }}</button>
      <button v-if="file.env.value.share" type="button" class="btn" :disabled="busy" @click="run(file.send)">{{ t('progressFile.send') }}</button>
      <button type="button" class="btn btn--link" @click="open = false">{{ t('install.howTo.close') }}</button>
    </p>
    <p role="status" class="howto__status">{{ status }}</p>
  </dialog>
</template>

<style scoped lang="scss">
.howto {
  @include surface;
  max-width: min(32rem, calc(100vw - 2 * #{$space-4}));
  padding: $space-5;
  color: var(--text);

  &::backdrop {
    background: rgb(0 0 0 / 50%);
  }

  > * {
    margin: 0 0 $space-3;
  }

  &__title {
    font-size: $text-lg;
  }

  &__subtitle {
    font-size: $text-base;
  }

  &__steps {
    display: grid;
    gap: $space-2;
    padding-left: $space-5;
  }

  &__actions {
    display: flex;
    flex-wrap: wrap;
    gap: $space-2 $space-3;
    margin-bottom: 0;
  }

  &__status:empty {
    display: none;
  }
}
</style>
