<script setup lang="ts">
// The result of an answer: an icon and words, never colour alone, announced politely to screen readers.
// `compact`: one line. The ✓/✗ and the marked answer button show the verdict, so its words ("Not quite.")
// are kept for screen readers only.
defineProps<{ state: 'correct' | 'wrong' | null, compact?: boolean }>()
const { t } = useI18n()
</script>

<template>
  <p class="feedback" :class="[state && `feedback--${state}`, { 'feedback--compact': compact }]" role="status" aria-live="polite">
    <template v-if="state">
      <span class="feedback__icon" aria-hidden="true">{{ state === 'correct' ? '✓' : '✗' }}</span>
      <!-- An explicit space: Vue drops whitespace between elements when it is only a line break. -->
      <strong :class="{ 'visually-hidden': compact }">{{ state === 'correct' ? t('common.correct') : t('common.wrong') }}.</strong>{{ ' ' }}<slot />
    </template>
  </p>
</template>

<style scoped lang="scss">
.feedback {
  // Two lines are kept free from the start, so the Next button and anything below don't jump when it fills.
  min-height: 3em;
  line-height: 1.5;
  font-weight: 600;
  margin: 0;

  &--correct { color: var(--good); }
  &--wrong { color: var(--bad); }

  &__icon {
    margin-inline-end: $space-1;
  }

  :deep(span[lang='th']) {
    color: var(--ink);
  }
}

// One line, exactly as tall as a 🔊 button, so it sits where the question sat. The line height is the
// button height and each 🔊 is aligned to the top of the line, so text and buttons share one centre line
// with nothing poking out (negative margins used to do this, and pushed the 🔊 above the line).
// This rule lives here, not in the game styles, so it can't lose to the base .feedback rule above.
.feedback.feedback--compact {
  --feedback-line: 44px;
  --feedback-button: 44px;

  min-height: var(--feedback-line);
  line-height: var(--feedback-line);
  white-space: nowrap;
  text-align: center;

  :deep(.play) {
    vertical-align: top;
    margin-block-start: calc((var(--feedback-line) - var(--feedback-button)) / 2);
  }

  :deep(.play__icon) {
    width: var(--feedback-button);
    height: var(--feedback-button);
  }

  // Phones under 400px wide: slightly smaller text and a 36px 🔊 (still well above the 24px minimum
  // target), so every answer's feedback stays on one line.
  @media (max-width: 399.98px) {
    --feedback-button: 36px;

    font-size: 0.875rem;
  }
}

// A 🔊 inside the feedback always has a little space before it, whatever comes first.
:slotted(.play) {
  margin-inline-start: $space-2;
  vertical-align: middle;
}

// A second line inside the feedback (e.g. Class Sort's memory sentence after a mistake).
:slotted(.feedback__hint) {
  display: block;
  color: var(--muted);
  font-size: $text-sm;
}
</style>
