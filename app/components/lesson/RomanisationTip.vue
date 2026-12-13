<script setup lang="ts">
// The romanisation suggestion (Stage 6.4): once, on Set 3's results (15 letters and 6 vowels in), while
// romanisation is still on. A suggestion with an undo, never a switch made for the learner; "Not yet" closes it
// for good (Settings → Show tips again brings it back, as for the card tips).
const ROMANISATION_TIP = 'romanisation-suggestion'
const { t } = useI18n()
const localePath = useLocalePath()
const settings = useSettingsStore()
const hidden = ref(false)
const show = computed(() => settings.loaded && (hidden.value || (settings.settings.showRomanisation && !settings.settings.seenTips.includes(ROMANISATION_TIP))))
function hide() {
  settings.update({ showRomanisation: false })
  settings.markTipSeen(ROMANISATION_TIP)
  hidden.value = true
}
</script>

<template>
  <section v-if="show" class="roman-tip" aria-labelledby="roman-tip-heading">
    <template v-if="!hidden">
      <h2 id="roman-tip-heading" class="roman-tip__heading">{{ t('romanTip.heading') }}</h2>
      <p>{{ t('romanTip.body') }}</p>
      <p class="roman-tip__actions">
        <button type="button" class="btn" @click="hide">{{ t('romanTip.hide') }}</button>
        <button type="button" class="btn btn--link" @click="settings.markTipSeen(ROMANISATION_TIP)">{{ t('romanTip.notYet') }}</button>
      </p>
    </template>
    <p v-else id="roman-tip-heading" role="status">
      {{ t('romanTip.done') }} <NuxtLink :to="`${localePath('/settings')}#romanisation`">{{ t('romanTip.doneLink') }}</NuxtLink>
    </p>
  </section>
</template>

<style scoped lang="scss">
.roman-tip {
  @include surface;
  display: grid;
  gap: $space-2;
  padding: $space-3 $space-4;
  border: 2px solid var(--accent);

  p {
    margin: 0;
  }

  &__heading {
    margin: 0;
    font-size: $text-lg;
  }

  &__actions {
    display: flex;
    flex-wrap: wrap;
    gap: $space-3;
  }
}
</style>
