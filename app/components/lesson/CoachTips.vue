<script setup lang="ts">
import { placeCoach, type CoachSide } from '~/utils/coachPlacement'
import { scrollBehavior } from '~/utils/gameFrame'

// A short tour of a card (Stage 6.3): each tip outlines one part of the card (its `data-tip` elements) and
// explains it in a panel fixed to the top or bottom of the screen, whichever side the part isn't on (Stage 6.4).
// When the part doesn't fit beside the panel either way, the page scrolls it into the space left
// (utils/coachPlacement.ts). Not modal: the card still works (🔊, R). Enter or → goes to the next tip, ← back,
// Esc closes. Shown once per kind of card; "Don't show tips again" ends every card tour.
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
const panel = ref<HTMLElement | null>(null)
const title = ref<HTMLElement | null>(null)
const titleId = useId()
const side = ref<CoachSide>('bottom')

let marked: Element[] = []

/** Until when a scroll of ours is still moving (resizes then are the browser's bars hiding: ignored). */
let scrollingUntil = 0

/** Puts the panel on the side away from the outlined part, and scrolls only if it must. */
function place(scroll: boolean) {
  if (!panel.value || !marked.length) return
  const boxes = marked.map(el => el.getBoundingClientRect())
  const root = document.documentElement
  const { side: next, scroll: by } = placeCoach({
    viewport: window.innerHeight,
    target: { top: Math.min(...boxes.map(b => b.top)), bottom: Math.max(...boxes.map(b => b.bottom)) },
    panel: panel.value.offsetHeight,
    canScroll: { up: window.scrollY, down: root.scrollHeight - window.innerHeight - window.scrollY },
    current: side.value,
  })
  side.value = next
  if (scroll && by !== 0) {
    scrollingUntil = performance.now() + 800
    window.scrollBy({ top: by, behavior: scrollBehavior() })
  }
}

async function highlight() {
  // After a tick: the new tip's text is in the panel before it is measured, and on the first tip the card's box
  // (props.root, a template ref of the lesson's) has been handed over.
  await nextTick()
  // An attribute, not a class: Vue rewrites the class of an element with a bound class (the vowel's ring while
  // it plays), which would wipe an outline added by hand.
  for (const el of marked) el.removeAttribute('data-coach-target')
  marked = tip.value && props.root ? [...props.root.querySelectorAll(`[data-tip="${tip.value.target}"]`)] : []
  for (const el of marked) el.setAttribute('data-coach-target', '')
  place(true)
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

// Browser bars showing or hiding change the visible height: the side is chosen again, without scrolling.
const onResize = () => {
  if (performance.now() > scrollingUntil) place(false)
}
watch(index, () => void highlight())
onMounted(() => {
  // Room below the page, so every part of the card can scroll clear of the panel.
  document.documentElement.classList.add('coach-open')
  window.addEventListener('resize', onResize)
  void highlight()
})
onBeforeUnmount(() => {
  for (const el of marked) el.removeAttribute('data-coach-target')
  document.documentElement.classList.remove('coach-open')
  window.removeEventListener('resize', onResize)
})
</script>

<template>
  <div v-if="tip" ref="panel" class="coach" :class="`coach--${side}`" role="dialog" aria-modal="false" :aria-labelledby="titleId" @keydown="onKey">
    <h2 :id="titleId" ref="title" tabindex="-1" class="coach__title">
      <span class="coach__count">{{ t('coach.count', { n: index + 1, total: tips.length }) }}</span>
      {{ tip.title }}
    </h2>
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
  z-index: 20;
  width: min(40rem, 100%);
  margin-inline: auto;
  padding: $space-3 $space-4;
  border: 2px solid var(--accent);
  background: var(--surface);
  color: var(--text);

  // Away from the part it's about: the bottom of the screen (clear of the iPhone home bar) or the top.
  &--bottom {
    bottom: 0;
    padding-bottom: calc(#{$space-3} + env(safe-area-inset-bottom));
    border-bottom: 0;
    border-radius: 12px 12px 0 0;
    box-shadow: 0 -4px 20px rgb(0 0 0 / 20%);
  }

  &--top {
    top: 0;
    padding-top: calc(#{$space-3} + env(safe-area-inset-top));
    border-top: 0;
    border-radius: 0 0 12px 12px;
    box-shadow: 0 4px 20px rgb(0 0 0 / 20%);
  }

  > * {
    margin: 0;
  }

  // "Tip 2 of 5" on the title's line, so the panel takes less of a small screen.
  &__title {
    margin-bottom: $space-1;
    font-size: $text-lg;
  }

  &__count {
    margin-inline-end: $space-2;
    color: var(--muted);
    font-size: $text-sm;
    font-weight: 400;
  }

  &__body {
    margin-bottom: $space-3;
  }

  &__actions {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: $space-2 $space-3;
  }

  &__never {
    margin-inline-start: auto;
    font-size: $text-sm;
  }

  // Phones: tighter, so the panel covers less of the card.
  @media (max-width: 479.98px), (max-height: 699.98px) {
    padding-inline: $space-3;

    &--bottom {
      padding-top: $space-2;
    }

    &--top {
      padding-bottom: $space-2;
    }

    &__title {
      font-size: $text-base;
    }

    &__body {
      margin-bottom: $space-2;
      font-size: $text-sm;
    }
  }
}
</style>
