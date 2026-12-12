<script setup lang="ts">
// A short tour of a card (Stage 6.3): each tip outlines one part of the card (its `data-tip` elements) and
// explains it in a panel fixed to the bottom of the screen, which can't cover the part it points at (that part
// is scrolled into view above it). Not modal: the card still works (🔊, R). Enter or → goes to the next tip,
// ← back, Esc closes. Shown once per kind of card; "Don't show tips again" ends every card tour.
export interface CoachTip { target: string, title: string, body: string }

const props = defineProps<{
  tips: readonly CoachTip[]
  /** The element holding the card. */
  root: HTMLElement | null
}>()
const emit = defineEmits<{ done: [neverAgain: boolean] }>()
const { t } = useI18n()

const index = ref(0)
const tip = computed(() => props.tips[index.value])
const last = computed(() => index.value >= props.tips.length - 1)
const title = ref<HTMLElement | null>(null)
const titleId = useId()

let marked: Element[] = []
function highlight() {
  for (const el of marked) el.classList.remove('coach-target')
  marked = tip.value && props.root ? [...props.root.querySelectorAll(`[data-tip="${tip.value.target}"]`)] : []
  for (const el of marked) el.classList.add('coach-target')
  marked[0]?.scrollIntoView({ block: 'center' })
  title.value?.focus({ preventScroll: true })
}

function next() {
  if (last.value) emit('done', false)
  else index.value += 1
}
function back() {
  if (index.value === 0) return false
  index.value -= 1
}
useShortcuts({ enter: next, next, previous: back })
function onKey(e: KeyboardEvent) {
  if (e.key === 'Escape') {
    e.preventDefault()
    emit('done', false)
  }
}

watch(index, () => void nextTick(highlight))
onMounted(() => {
  // Room below the page, so every part of the card can scroll above the panel.
  document.documentElement.classList.add('coach-open')
  void nextTick(highlight)
})
onBeforeUnmount(() => {
  for (const el of marked) el.classList.remove('coach-target')
  document.documentElement.classList.remove('coach-open')
})
</script>

<template>
  <div v-if="tip" class="coach" role="dialog" aria-modal="false" :aria-labelledby="titleId" @keydown="onKey">
    <p class="coach__count">{{ t('coach.count', { n: index + 1, total: tips.length }) }}</p>
    <h2 :id="titleId" ref="title" tabindex="-1" class="coach__title">{{ tip.title }}</h2>
    <p class="coach__body">{{ tip.body }}</p>
    <p class="coach__actions">
      <button v-if="index > 0" type="button" class="btn btn--small" aria-keyshortcuts="ArrowLeft" @click="back">{{ t('coach.back') }}</button>
      <button type="button" class="btn btn--small btn--primary" aria-keyshortcuts="Enter ArrowRight" @click="next">
        {{ last ? t('coach.done') : t('coach.next') }}<KeyHint k="Enter" />
      </button>
      <button type="button" class="btn btn--link coach__never" @click="emit('done', true)">{{ t('coach.never') }}</button>
    </p>
  </div>
</template>

<style scoped lang="scss">
.coach {
  position: fixed;
  inset-inline: 0;
  bottom: 0;
  z-index: 20;
  width: min(40rem, 100%);
  margin-inline: auto;
  padding: $space-3 $space-4 calc(#{$space-3} + env(safe-area-inset-bottom));
  border: 2px solid var(--accent);
  border-bottom: 0;
  border-radius: 12px 12px 0 0;
  background: var(--surface);
  box-shadow: 0 -4px 20px rgb(0 0 0 / 20%);
  color: var(--text);

  > p {
    margin: 0;
  }

  &__count {
    color: var(--muted);
    font-size: $text-sm;
  }

  &__title {
    margin: 0 0 $space-1;
    font-size: $text-lg;
  }

  &__body {
    margin-bottom: $space-3 !important;
  }

  &__actions {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: $space-2 $space-3;
  }

  &__never {
    margin-inline-start: auto;
  }
}
</style>
