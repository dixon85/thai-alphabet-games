<script setup lang="ts">
// 2–4 answer buttons with number-key shortcuts. After an answer, the right option and the chosen one
// are marked with an icon and hidden text as well as colour.
export interface QuizOption {
  id: string
  /** Main text (a name, a sound). */
  label?: string
  /** A Thai glyph or word, shown large. */
  thai?: string
  /** Smaller second line. */
  sub?: string
}

const props = withDefaults(defineProps<{
  options: readonly QuizOption[]
  /** The option chosen, once answered. */
  chosen?: string | null
  /** The right option, revealed once answered. */
  correct?: string | null
  /** Listen for keys 1–4. Turn off when another control on the page uses number keys. */
  shortcuts?: boolean
  /** Accessible name for the group of options. */
  label: string
}>(), { chosen: null, correct: null, shortcuts: true })

const emit = defineEmits<{ choose: [id: string] }>()
const { t } = useI18n()

const answered = computed(() => props.chosen !== null)

function choose(id: string) {
  if (!answered.value) emit('choose', id)
}

function onKey(e: KeyboardEvent) {
  if (!props.shortcuts || e.ctrlKey || e.metaKey || e.altKey) return
  const target = e.target as HTMLElement | null
  if (target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) return
  const n = Number(e.key)
  const option = Number.isInteger(n) && n >= 1 ? props.options[n - 1] : undefined
  if (option) {
    e.preventDefault()
    choose(option.id)
  }
}

onMounted(() => window.addEventListener('keydown', onKey))
onBeforeUnmount(() => window.removeEventListener('keydown', onKey))

function stateOf(id: string): 'right' | 'wrong' | null {
  if (!answered.value) return null
  if (id === props.correct) return 'right'
  if (id === props.chosen) return 'wrong'
  return null
}
</script>

<template>
  <div class="options" role="group" :aria-label="label">
    <button
      v-for="(o, i) in options"
      :key="o.id"
      type="button"
      class="option"
      :class="[stateOf(o.id) && `option--${stateOf(o.id)}`, o.thai && !o.label && 'option--glyph']"
      :aria-disabled="answered"
      @click="choose(o.id)"
    >
      <kbd class="option__key" aria-hidden="true">{{ i + 1 }}</kbd>
      <span class="option__body">
        <ThaiText v-if="o.thai" class="option__thai">{{ o.thai }}</ThaiText>
        <span v-if="o.label" class="option__label">{{ o.label }}</span>
        <span v-if="o.sub" class="option__sub">{{ o.sub }}</span>
      </span>
      <span v-if="stateOf(o.id)" class="option__mark">
        <span aria-hidden="true">{{ stateOf(o.id) === 'right' ? '✓' : '✗' }}</span>
        <span class="visually-hidden">({{ stateOf(o.id) === 'right' ? t('common.rightAnswer') : t('common.yourAnswer') }})</span>
      </span>
    </button>
  </div>
</template>

<style scoped lang="scss">
.options {
  display: grid;
  // 2 × 2 at every width: four short answers fit side by side even at 320px.
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: $space-3;

  @include below(440px) {
    gap: $space-2;
  }
  width: 100%;
  max-width: 44rem;
}

.option {
  position: relative;
  display: flex;
  align-items: center;
  gap: $space-3;
  min-height: 64px;
  padding: $space-3 $space-4;

  @include below(440px) {
    min-height: 56px;
    padding: $space-2 $space-3;
    gap: $space-2;

    // Short phone screens: a little less height (still above the 44px minimum).
    @media (max-height: 640px) {
      min-height: 48px;
    }
  }
  border: 2px solid var(--line);
  border-radius: $radius-card;
  background: var(--surface);
  text-align: left;
  cursor: pointer;

  &:hover:not([aria-disabled='true']) {
    border-color: var(--ink);
  }

  &[aria-disabled='true'] {
    cursor: default;
  }

  &--right {
    border-color: var(--good);
    border-width: 3px;
  }

  &--wrong {
    border-color: var(--bad);
    border-style: dashed;
    border-width: 3px;
  }

  &--glyph .option__thai {
    font-size: $text-3xl;
    font-weight: 600;
  }

  // Number-key hints only help with a physical keyboard.
  &__key {
    @include below($breakpoint-md) {
      display: none;
    }

    flex: none;
    min-width: 1.75rem;
    padding: 0 $space-1;
    border: 1px solid var(--line);
    border-radius: 4px;
    color: var(--muted);
    font-family: $font-display;
    font-size: $text-sm;
    text-align: center;
  }

  &__body {
    display: flex;
    flex-direction: column;
    flex: 1;
  }

  &__thai {
    font-size: $text-xl;
  }

  &__label {
    font-weight: 700;
  }

  &__sub {
    color: var(--muted);
    font-size: $text-sm;
  }

  &__mark {
    position: absolute;
    top: $space-1;
    right: $space-2;
    font-size: $text-lg;
    font-weight: 700;
  }

  &--right &__mark { color: var(--good); }
  &--wrong &__mark { color: var(--bad); }
}
</style>
