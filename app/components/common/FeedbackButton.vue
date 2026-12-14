<script setup lang="ts">
// Report a problem (Stage 6.5), trial builds only. 'fab': floating at the bottom left of ordinary pages (the
// layout). 'bar': a flag in a game or lesson bar, where a floating button would cover answers, Continue or the
// keyboard; while one shows, the floating one steps aside (useFeedbackBars).
const props = withDefaults(defineProps<{ variant?: 'fab' | 'bar', where?: string }>(), { variant: 'fab', where: undefined })
const { t } = useI18n()
const open = useFeedbackOpen()
const bars = useFeedbackBars()

if (props.variant === 'bar') {
  onMounted(() => bars.value++)
  onBeforeUnmount(() => bars.value--)
}
else {
  // Room below the page's last line, and keyboard focus never scrolled underneath the button (WCAG 2.4.11).
  onMounted(() => document.documentElement.classList.add('has-report-fab'))
  onBeforeUnmount(() => document.documentElement.classList.remove('has-report-fab'))
}
</script>

<template>
  <button
    type="button"
    :class="variant === 'bar' ? 'icon-btn' : 'report-fab'"
    :aria-label="t('feedback.button')"
    :title="t('feedback.button')"
    aria-haspopup="dialog"
    @click="open = { where }"
  >
    <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path d="M5 21V4m0 0h11l-2 4 2 4H5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" />
    </svg>
    <span v-if="variant === 'fab'" class="report-fab__label" aria-hidden="true">{{ t('feedback.button') }}</span>
  </button>
</template>

<style scoped lang="scss">
.report-fab {
  position: fixed;
  z-index: 50;
  bottom: max(#{$space-3}, env(safe-area-inset-bottom));
  left: max(#{$space-3}, env(safe-area-inset-left));
  display: inline-flex;
  align-items: center;
  gap: $space-2;
  min-width: 48px;
  min-height: 48px;
  padding: 0 $space-3;
  border: 2px solid var(--ink);
  border-radius: 999px;
  background: var(--surface);
  color: var(--ink);
  font-weight: 700;
  box-shadow: 0 2px 8px rgb(0 0 0 / 25%);
  cursor: pointer;

  svg {
    width: 22px;
    height: 22px;
    flex: none;
  }

  &:hover {
    background: var(--bg);
  }

  &:focus-visible {
    @include focus-ring;
  }

  // Phones: the flag alone, so it covers as little as it can. Its name is still read out and shown as a tooltip.
  @media (width < 600px) {
    padding: 0;
    justify-content: center;

    .report-fab__label {
      display: none;
    }
  }
}

@media print {
  .report-fab {
    display: none;
  }
}
</style>
