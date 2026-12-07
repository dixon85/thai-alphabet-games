<script setup lang="ts">
// A row of labelled figures: score, accuracy, WPM, time.
defineProps<{
  items: readonly { label: string, value: string | number }[]
  /** One short line ("12 WPM · 95% accuracy"), for use while a game is playing. */
  compact?: boolean
}>()
</script>

<template>
  <dl class="stats" :class="{ 'stats--compact': compact }">
    <div v-for="item in items" :key="item.label" class="stats__item">
      <dt>{{ item.label }}</dt>
      <dd>{{ item.value }}</dd>
    </div>
  </dl>
</template>

<style scoped lang="scss">
.stats {
  display: flex;
  flex-wrap: wrap;
  gap: $space-4 $space-6;
  margin: 0;

  &__item {
    display: flex;
    flex-direction: column-reverse;
  }

  dt {
    color: var(--muted);
    font-size: $text-sm;
    text-transform: uppercase;
    letter-spacing: 0.06em;
  }

  dd {
    margin: 0;
    font-family: $font-display;
    font-size: $text-xl;
    font-weight: 700;
    font-variant-numeric: tabular-nums;
  }

  &--compact {
    gap: $space-1 $space-3;
    justify-content: center;

    .stats__item {
      flex-direction: row-reverse;
      align-items: baseline;
      gap: 0.3em;

      & + .stats__item::before {
        content: '·';
        order: 3;
        margin-inline-end: $space-2;
        color: var(--muted);
      }
    }

    dt {
      font-size: $text-sm;
      text-transform: lowercase;
      letter-spacing: 0;
    }

    dd {
      font-size: $text-lg;
    }
  }
}
</style>
