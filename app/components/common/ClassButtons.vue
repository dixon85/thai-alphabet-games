<script setup lang="ts">
import type { ConsonantClass } from '#shared/types/content'

// Mid / High / Low buttons with shape and name, keys 1–3.
const props = withDefaults(defineProps<{
  chosen?: ConsonantClass | null
  correct?: ConsonantClass | null
  shortcuts?: boolean
  label: string
}>(), { chosen: null, correct: null, shortcuts: true })

const emit = defineEmits<{ choose: [cls: ConsonantClass] }>()
const { t } = useI18n()

const classes: readonly ConsonantClass[] = ['mid', 'high', 'low']
const shapes: Record<ConsonantClass, string> = { mid: '●', high: '▲', low: '▼' }
const answered = computed(() => props.chosen !== null)

function choose(cls: ConsonantClass) {
  if (!answered.value) emit('choose', cls)
}

// 1–3 answer (by key position, so the Thai layout doesn't matter). Once answered, the keys pass on to Next.
useShortcuts({
  choice: (n) => {
    const cls = classes[n - 1]
    if (!cls || answered.value) return false
    choose(cls)
  },
}, () => props.shortcuts)

function stateOf(cls: ConsonantClass): 'right' | 'wrong' | null {
  if (!answered.value) return null
  if (cls === props.correct) return 'right'
  if (cls === props.chosen) return 'wrong'
  return null
}
</script>

<template>
  <div class="class-buttons" role="group" :aria-label="label">
    <button
      v-for="(cls, i) in classes"
      :key="cls"
      type="button"
      class="class-button"
      :class="[`class-button--${cls}`, stateOf(cls) && `class-button--${stateOf(cls)}`]"
      :aria-disabled="answered"
      @click="choose(cls)"
    >
      <KeysOnly as="kbd" aria-hidden="true">{{ i + 1 }}</KeysOnly>
      <span aria-hidden="true">{{ shapes[cls] }}</span>
      {{ t(`content.class.${cls}`) }}
      <span v-if="stateOf(cls)" class="class-button__mark">
        <span aria-hidden="true">{{ stateOf(cls) === 'right' ? '✓' : '✗' }}</span>
        <span class="visually-hidden">({{ stateOf(cls) === 'right' ? t('common.rightAnswer') : t('common.yourAnswer') }})</span>
      </span>
    </button>
  </div>
</template>

<style scoped lang="scss">
.class-buttons {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: $space-3;
  width: 100%;
  max-width: 36rem;

  // Three across even at 320 px (Stage 6.4): stacked, they made the Tone Calculator taller than a short phone.
  @include below($breakpoint-sm) {
    gap: $space-2;
  }
}

.class-button {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: $space-2;
  min-height: 64px;
  padding: $space-3;
  border: 3px solid currentColor;
  border-radius: $radius-card;
  background: var(--surface);
  font-weight: 700;
  cursor: pointer;

  &--mid { color: var(--mid); }
  &--high { color: var(--high); }
  &--low { color: var(--low); }

  &[aria-disabled='true'] { cursor: default; }
  &--wrong { border-style: dashed; }

  &--right {
    outline: 3px solid var(--good);
    outline-offset: 2px;
  }

  // Narrow: the shape above the class name, so three fit across.
  @include below($breakpoint-sm) {
    flex-direction: column;
    gap: $space-1;
    padding: $space-2 $space-1;
    text-align: center;
  }

  // Number keys only with a keyboard (KeysOnly).
  kbd {
    font-family: $font-display;
    font-size: $text-sm;
    color: var(--muted);
  }
}
</style>
