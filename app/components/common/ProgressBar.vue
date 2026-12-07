<script setup lang="ts">
// "Question n of N" with a native progress element, so assistive tech reads the value.
const props = defineProps<{
  current: number
  total: number
  /** Keep the text for screen readers only (the game bar already shows it). */
  hideLabel?: boolean
}>()
const { t } = useI18n()
const id = useId()
const label = computed(() => t('common.questionOf', { current: props.current, total: props.total }))
</script>

<template>
  <div class="progress">
    <label :for="id" class="progress__label" :class="{ 'visually-hidden': hideLabel }">{{ label }}</label>
    <progress :id="id" :value="current" :max="total">{{ label }}</progress>
  </div>
</template>

<style scoped lang="scss">
.progress {
  display: grid;
  gap: $space-1;
  width: 100%;

  &__label {
    color: var(--muted);
    font-size: $text-sm;
  }

  progress {
    appearance: none;
    width: 100%;
    height: 8px;
    border: 0;
    border-radius: $radius-pill;
    background: var(--bg);
    overflow: hidden;

    &::-webkit-progress-bar { background: var(--bg); }
    &::-webkit-progress-value { background: var(--accent); }
    &::-moz-progress-bar { background: var(--accent); }
  }
}
</style>
