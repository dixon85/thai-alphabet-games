<script setup lang="ts">
import { countLessonsDone } from '#content/curriculum'

// Add to Home Screen (Stages 5.4 and 5.4.1), where the page can start installing (composables/useInstall.ts):
// the browser's install prompt, or in Safari on iPhone and iPad the how-to.
// - 'card': a slim banner on the home page, below the hero. Only once the learner has done a lesson (asking before they've tried anything is too
//   early), not while Safari's "may soon clear it" card shows (it has the same button), and until No thanks,
//   which is remembered on this device.
// - 'button': Settings and Safari's save cards; always offered there, so No thanks never stops anyone.
const props = withDefaults(defineProps<{ variant?: 'card' | 'button' }>(), { variant: 'button' })

const { t } = useI18n()
const settings = useSettingsStore()
const progress = useProgressStore()
const file = useProgressFile()
const { kind, prompt } = useInstall()
const howTo = ref(false)
const titleId = useId()
// After mounting: the server can't know the browser, so the first render matches the server's (nothing).
const mounted = ref(false)
onMounted(() => (mounted.value = true))

const canStart = computed(() => mounted.value && (kind.value === 'prompt' || kind.value === 'safari'))
const showCard = computed(() => canStart.value && props.variant === 'card'
  && !settings.settings.installDismissed
  && progress.loaded && countLessonsDone(progress.data.lessons) > 0
  && !file.safariAwayDue.value)

async function add() {
  if (kind.value === 'safari') howTo.value = true
  else await prompt()
}
</script>

<template>
  <!-- One root element (or none), so a class from the page lands on it. -->
  <aside v-if="showCard" class="install-banner" :aria-labelledby="titleId">
    <p class="install-banner__text">
      <span aria-hidden="true">📲</span> <strong :id="titleId">{{ t('install.cardHeading') }}</strong> {{ t('install.cardBody') }}
    </p>
    <p class="install-banner__actions">
      <button type="button" class="btn btn--primary btn--small" @click="add">{{ t('install.button') }}</button>
      <button type="button" class="btn btn--link" @click="settings.update({ installDismissed: true })">{{ t('install.dismiss') }}</button>
    </p>
    <InstallHowTo v-if="kind === 'safari'" v-model:open="howTo" />
  </aside>
  <span v-else-if="canStart && variant === 'button'" class="install">
    <button type="button" class="btn" @click="add">{{ t('install.button') }}</button>
    <InstallHowTo v-if="kind === 'safari'" v-model:open="howTo" />
  </span>
</template>

<style scoped lang="scss">
.install-banner {
  @include surface;
  display: flex;
  flex-wrap: wrap;
  gap: $space-2 $space-4;
  align-items: center;
  justify-content: space-between;
  padding: $space-3 $space-4;
  border-left: 4px solid var(--accent);

  > p {
    margin: 0;
  }

  &__actions {
    display: flex;
    flex-wrap: wrap;
    gap: $space-2 $space-3;
    align-items: center;
  }
}
</style>
