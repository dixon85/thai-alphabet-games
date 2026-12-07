<script setup lang="ts">
import type { ConsonantClass } from '#shared/types/content'

// Class is never shown by colour alone (WCAG 1.4.1): each has a shape and its name.
defineProps<{ cls: ConsonantClass }>()
const { t } = useI18n()

const shapes: Record<ConsonantClass, string> = { mid: '●', high: '▲', low: '▼' }
</script>

<template>
  <span class="class-badge" :class="`class-badge--${cls}`">
    <span class="class-badge__shape" aria-hidden="true">{{ shapes[cls] }}</span>
    {{ t(`content.class.${cls}`) }}
  </span>
</template>

<style scoped lang="scss">
.class-badge {
  display: inline-flex;
  align-items: center;
  gap: $space-1;
  padding: 0 $space-3;
  border: 2px solid currentColor;
  border-radius: $radius-pill;
  font-weight: 700;
  font-size: $text-sm;
  line-height: 1.8;

  &--mid { color: var(--mid); }
  &--high { color: var(--high); }
  &--low { color: var(--low); }

  &__shape {
    font-size: 0.8em;
  }
}
</style>
