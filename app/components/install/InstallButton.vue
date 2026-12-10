<script setup lang="ts">
// Add to Home Screen (Stage 5.4). Shown only while the app runs in a browser tab that can install it
// (composables/useInstall.ts): it opens the browser's install prompt, or in Safari on iPhone and iPad the how-to.
// - 'card': the home page; can be dismissed, which is remembered on this device.
// - 'button': Settings and Safari's save cards; always offered there, so dismissing the card never stops anyone.
const props = withDefaults(defineProps<{ variant?: 'card' | 'button' }>(), { variant: 'button' })

const { t } = useI18n()
const settings = useSettingsStore()
const { kind, prompt } = useInstall()
const howTo = ref(false)
const titleId = useId()

const show = computed(() => kind.value !== null && !(props.variant === 'card' && settings.settings.installDismissed))

async function add() {
  if (kind.value === 'safari') howTo.value = true
  else await prompt()
}
</script>

<template>
  <ClientOnly>
    <section v-if="show && variant === 'card'" class="install-card" :aria-labelledby="titleId">
      <h2 :id="titleId" class="install-card__title"><span aria-hidden="true">📲</span> {{ t('install.cardHeading') }}</h2>
      <p class="install-card__body">{{ t('install.cardBody') }}</p>
      <p class="install-card__actions">
        <button type="button" class="btn btn--primary" @click="add">{{ t('install.button') }}</button>
        <button type="button" class="btn btn--link" @click="settings.update({ installDismissed: true })">{{ t('install.dismiss') }}</button>
      </p>
    </section>
    <button v-else-if="show" type="button" class="btn" @click="add">{{ t('install.button') }}</button>
    <InstallHowTo v-if="kind === 'safari'" v-model:open="howTo" />
  </ClientOnly>
</template>

<style scoped lang="scss">
.install-card {
  @include surface;
  display: grid;
  gap: $space-2;
  padding: $space-4;
  border-left: 4px solid var(--accent);

  > * {
    margin: 0;
  }

  &__title {
    font-size: $text-lg;
  }

  &__actions {
    display: flex;
    flex-wrap: wrap;
    gap: $space-2 $space-3;
  }
}
</style>
