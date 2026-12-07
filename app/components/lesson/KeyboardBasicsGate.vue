<script setup lang="ts">
// Keyboard basics is for computer keyboards. On a phone or tablet without one, a short note explains that and
// offers to skip the unit (it can be done later on a computer); "Do it anyway" shows the lesson.
const { t } = useI18n()
const localePath = useLocalePath()
const progress = useProgressStore()
const likely = useLikelyInput()
const goAhead = ref(false)
const show = computed(() => goAhead.value || likely.value === 'keys' || progress.data.typing === 'no')

function skip() {
  progress.setTyping('skipped')
  void navigateTo(localePath('/lessons'))
}
</script>

<template>
  <slot v-if="show" />
  <section v-else class="game__stage gate">
    <h2>{{ t('lessons.keyboardPhoneTitle') }}</h2>
    <p>{{ t('lessons.keyboardPhoneBody') }}</p>
    <p class="gate__actions">
      <button type="button" class="btn btn--primary" @click="skip">{{ t('lessons.keyboardSkip') }}</button>
      <button type="button" class="btn" @click="goAhead = true">{{ t('lessons.keyboardAnyway') }}</button>
    </p>
  </section>
</template>

<style scoped lang="scss">
.gate {
  h2,
  p {
    margin: 0;
  }

  h2 {
    font-size: $text-xl;
  }

  &__actions {
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    gap: $space-3;
  }
}
</style>
