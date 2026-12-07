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

function onKey(e: KeyboardEvent) {
  if (!props.shortcuts || e.ctrlKey || e.metaKey || e.altKey) return
  const cls = classes[Number(e.key) - 1]
  if (cls) {
    e.preventDefault()
    choose(cls)
  }
}

onMounted(() => window.addEventListener('keydown', onKey))
onBeforeUnmount(() => window.removeEventListener('keydown', onKey))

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
      <kbd aria-hidden="true">{{ i + 1 }}</kbd>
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

  @include below($breakpoint-sm) {
    grid-template-columns: 1fr;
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

  kbd {
    @include below($breakpoint-md) {
      display: none;
    }

    font-family: $font-display;
    font-size: $text-sm;
    color: var(--muted);
  }
}
</style>
