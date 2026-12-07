<script setup lang="ts">
// Previous / next for the explorers. Both buttons keep their places; at either end the missing one shows disabled
// rather than vanishing, so the other doesn't jump. ← and → do the same from the keyboard.
export interface PagerItem {
  to: string
  /** Thai shown on the button. */
  glyph: string
  /** Full name for screen readers, e.g. "Next letter: kɔ̌ɔ kài". */
  label: string
}

const props = defineProps<{
  previous?: PagerItem
  next?: PagerItem
  /** Accessible name for the nav, e.g. "Letters". */
  navLabel: string
  /** Screen-reader text for a disabled button, e.g. "No previous letter". */
  noPrevious: string
  noNext: string
  /** Shown between the buttons, e.g. "3 of 9". */
  position?: string
  /** Fuller version for screen readers, e.g. "Letter 3 of 9, mid class". */
  positionLabel?: string
  /** Swiping left / right here goes to the next / previous item (the card). */
  swipeArea?: HTMLElement | null
}>()

const { t } = useI18n()
const localePath = useLocalePath()

const previousPath = () => (props.previous ? localePath(props.previous.to) : undefined)
const nextPath = () => (props.next ? localePath(props.next.to) : undefined)
useArrowNav(previousPath, nextPath)

// The swipe tip shows on the first letter or vowel page a learner opens, then never again.
const settings = useSettingsStore()
const showSwipeTip = ref(false)
// Wait until saved settings are loaded, so a returning learner doesn't see it flash up.
onMounted(() => {
  const stop = watch(() => settings.loaded, (loaded) => {
    if (!loaded) return
    void nextTick(() => stop())
    if (settings.settings.seenTips.includes('swipe')) return
    showSwipeTip.value = true
    settings.markTipSeen('swipe')
  }, { immediate: true })
})

// Swipe left for the next item, right for the previous one, like turning a page.
const go = (path?: string) => path && void navigateTo(path)
useSwipe(toRef(() => props.swipeArea ?? null), { onLeft: () => go(nextPath()), onRight: () => go(previousPath()) })
</script>

<template>
  <nav class="pager" :aria-label="navLabel">
    <NuxtLink v-if="previous" :to="localePath(previous.to)" class="btn pager__prev">
      <span aria-hidden="true">←</span>
      <ThaiText aria-hidden="true">{{ previous.glyph }}</ThaiText>
      <span class="visually-hidden">{{ previous.label }}</span>
    </NuxtLink>
    <button v-else type="button" class="btn pager__prev" disabled>
      <span aria-hidden="true">←</span>
      <span class="visually-hidden">{{ noPrevious }}</span>
    </button>

    <p v-if="position" class="pager__position">
      <span aria-hidden="true">{{ position }}</span>
      <span class="visually-hidden">{{ positionLabel ?? position }}</span>
    </p>

    <NuxtLink v-if="next" :to="localePath(next.to)" class="btn pager__next">
      <ThaiText aria-hidden="true">{{ next.glyph }}</ThaiText>
      <span class="visually-hidden">{{ next.label }}</span>
      <span aria-hidden="true">→</span>
    </NuxtLink>
    <button v-else type="button" class="btn pager__next" disabled>
      <span class="visually-hidden">{{ noNext }}</span>
      <span aria-hidden="true">→</span>
    </button>

    <p class="pager__tip">{{ t('explore.arrowTip') }}</p>
    <p v-if="showSwipeTip" class="pager__tip pager__tip--touch">{{ t('explore.swipeTip') }}</p>
  </nav>
</template>

<style scoped lang="scss">
.pager {
  display: grid;
  grid-template-columns: 1fr 1fr;
  align-items: center;
  gap: $space-2 $space-3;

  &__prev {
    justify-self: start;
    min-width: 6rem;
  }

  &__next {
    justify-self: end;
    min-width: 6rem;
  }

  &__position {
    margin: 0;
    color: var(--muted);
    font-variant-numeric: tabular-nums;
    white-space: nowrap;
  }

  &__tip {
    grid-column: 1 / -1;
    margin: 0;
    color: var(--muted);
    font-size: $text-sm;
    text-align: center;

    // Arrow keys only help with a physical keyboard; swiping only with a touch screen.
    @media (pointer: coarse) {
      display: none;
    }

    &--touch {
      display: none;

      @media (pointer: coarse) {
        display: block;
      }
    }
  }
}
</style>
